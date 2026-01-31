from fastapi import FastAPI, APIRouter, File, UploadFile, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from pathlib import Path
import os
import logging
from datetime import datetime, timezone
import uuid
from typing import List, Optional

from models.user import UserResponse
from models.issue import (IssueCreate, IssueResponse, IssueUpdate, CommentCreate, 
                          FeedbackCreate, MediaItem, Location, StatusHistoryItem, 
                          Comment, IssueStatus, IssuePriority, IssueCategory)
from models.announcement import (AnnouncementCreate, AnnouncementResponse, 
                                  NotificationCreate, NotificationResponse)
from models.lostfound import LostFoundCreate, LostFoundResponse, LostFoundStatus
from middleware.auth import get_current_user, require_role
from utils.ticket_generator import generate_ticket_id
from utils.cloudinary_utils import upload_file
from services.ai_service import ai_service

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Hostel Management System")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ============= AUTH ROUTES =============
from routes.auth import router as auth_router
api_router.include_router(auth_router)

# ============= ISSUE ROUTES =============
issue_router = APIRouter(prefix="/issues", tags=["Issues"])

@issue_router.post("/", response_model=IssueResponse, status_code=201)
async def create_issue(
    issue_data: IssueCreate,
    current_user: dict = Depends(get_current_user)
):
    user = current_user
    ticket_id = generate_ticket_id()
    issue_id = str(uuid.uuid4())
    
    ai_predictions = None
    try:
        prediction = await ai_service.predict_issue_category(issue_data.title, issue_data.description)
        ai_predictions = {
            "category": prediction.get("category"),
            "priority": prediction.get("priority"),
            "confidence_score": prediction.get("confidence"),
            "estimated_resolution_hours": prediction.get("estimated_hours")
        }
    except Exception as e:
        logger.error(f"AI prediction failed: {e}")
    
    issue_doc = {
        "id": issue_id,
        "ticket_id": ticket_id,
        "reporter_id": user["id"],
        "reporter_name": user["name"],
        "reporter_email": user["email"],
        "category": issue_data.category,
        "priority": issue_data.priority,
        "title": issue_data.title,
        "description": issue_data.description,
        "status": IssueStatus.REPORTED,
        "visibility": issue_data.visibility,
        "location": {
            "hostel": user.get("hostel", "N/A"),
            "block": user.get("block", "N/A"),
            "room": user.get("room", "N/A")
        },
        "media": [],
        "assigned_to": None,
        "assigned_to_name": None,
        "ai_predictions": ai_predictions,
        "status_history": [{
            "old_status": None,
            "new_status": IssueStatus.REPORTED,
            "updated_by": user["id"],
            "updated_by_name": user["name"],
            "remarks": "Issue reported",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }],
        "comments": [],
        "resolution": None,
        "feedback": None,
        "reported_at": datetime.now(timezone.utc).isoformat(),
        "closed_at": None,
        "is_duplicate": False,
        "merged_with": None,
        "views": 0,
        "upvotes": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.issues.insert_one(issue_doc)
    
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "recipient": "management",
        "type": "NEW_ISSUE",
        "title": "New Issue Reported",
        "message": f"{issue_data.category} issue reported in {user.get('hostel', 'N/A')}",
        "related_issue": issue_id,
        "link": f"/issues/{issue_id}",
        "is_read": False,
        "priority": issue_data.priority,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    return IssueResponse(**issue_doc)

@issue_router.get("/", response_model=List[IssueResponse])
async def get_issues(
    status: Optional[str] = None,
    category: Optional[str] = None,
    priority: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user)
):
    query = {}
    
    if status:
        query["status"] = status
    if category:
        query["category"] = category
    if priority:
        query["priority"] = priority
    
    if current_user["role"] == "student":
        query["$or"] = [
            {"reporter_id": current_user["id"]},
            {"visibility": "Public", "location.hostel": current_user.get("hostel")}
        ]
    
    skip = (page - 1) * limit
    issues = await db.issues.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    return [IssueResponse(**issue) for issue in issues]

@issue_router.get("/{issue_id}", response_model=IssueResponse)
async def get_issue(issue_id: str, current_user: dict = Depends(get_current_user)):
    issue = await db.issues.find_one({"id": issue_id}, {"_id": 0})
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    
    await db.issues.update_one({"id": issue_id}, {"$inc": {"views": 1}})
    issue["views"] += 1
    
    return IssueResponse(**issue)

@issue_router.patch("/{issue_id}/status", response_model=IssueResponse)
async def update_issue_status(
    issue_id: str,
    update_data: IssueUpdate,
    current_user: dict = Depends(get_current_user)
):
    issue = await db.issues.find_one({"id": issue_id}, {"_id": 0})
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    
    if current_user["role"] != "management":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    update_dict = {}
    if update_data.status:
        update_dict["status"] = update_data.status
        history_item = {
            "old_status": issue["status"],
            "new_status": update_data.status,
            "updated_by": current_user["id"],
            "updated_by_name": current_user["name"],
            "remarks": update_data.remarks,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.issues.update_one(
            {"id": issue_id},
            {"$push": {"status_history": history_item}}
        )
        
        if update_data.status == IssueStatus.RESOLVED:
            update_dict["resolution.resolved_at"] = datetime.now(timezone.utc).isoformat()
            update_dict["resolution.resolved_by"] = current_user["id"]
            update_dict["resolution.resolved_by_name"] = current_user["name"]
        elif update_data.status == IssueStatus.CLOSED:
            update_dict["closed_at"] = datetime.now(timezone.utc).isoformat()
    
    if update_data.assigned_to:
        assignee = await db.users.find_one({"id": update_data.assigned_to}, {"_id": 0})
        if assignee:
            update_dict["assigned_to"] = update_data.assigned_to
            update_dict["assigned_to_name"] = assignee["name"]
    
    if update_data.priority:
        update_dict["priority"] = update_data.priority
    
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.issues.update_one({"id": issue_id}, {"$set": update_dict})
    
    updated_issue = await db.issues.find_one({"id": issue_id}, {"_id": 0})
    return IssueResponse(**updated_issue)

@issue_router.post("/{issue_id}/comments", response_model=Comment)
async def add_comment(
    issue_id: str,
    comment_data: CommentCreate,
    current_user: dict = Depends(get_current_user)
):
    issue = await db.issues.find_one({"id": issue_id}, {"_id": 0})
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    
    comment_id = str(uuid.uuid4())
    comment = {
        "id": comment_id,
        "user_id": current_user["id"],
        "user_name": current_user["name"],
        "user_role": current_user["role"],
        "text": comment_data.text,
        "parent_comment": comment_data.parent_comment,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.issues.update_one({"id": issue_id}, {"$push": {"comments": comment}})
    
    return Comment(**comment)

@issue_router.post("/{issue_id}/upload", response_model=dict)
async def upload_issue_media(
    issue_id: str,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    issue = await db.issues.find_one({"id": issue_id}, {"_id": 0})
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    
    if issue["reporter_id"] != current_user["id"] and current_user["role"] != "management":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    file_content = await file.read()
    upload_result = await upload_file(file_content, folder="hostel-issues")
    
    if not upload_result:
        raise HTTPException(status_code=500, detail="File upload failed")
    
    media_item = {
        "url": upload_result["url"],
        "public_id": upload_result["public_id"],
        "file_type": upload_result["file_type"],
        "uploaded_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.issues.update_one({"id": issue_id}, {"$push": {"media": media_item}})
    
    return media_item

api_router.include_router(issue_router)

# ============= ANNOUNCEMENT ROUTES =============
announcement_router = APIRouter(prefix="/announcements", tags=["Announcements"])

@announcement_router.post("/", response_model=AnnouncementResponse, status_code=201)
async def create_announcement(
    announcement_data: AnnouncementCreate,
    current_user: dict = Depends(require_role(["management"]))
):
    announcement_id = str(uuid.uuid4())
    announcement_doc = {
        "id": announcement_id,
        "title": announcement_data.title,
        "description": announcement_data.description,
        "priority": announcement_data.priority,
        "category": announcement_data.category,
        "target_audience": announcement_data.target_audience.model_dump(),
        "created_by": current_user["id"],
        "created_by_name": current_user["name"],
        "is_pinned": announcement_data.is_pinned,
        "valid_from": datetime.now(timezone.utc).isoformat(),
        "expires_at": announcement_data.expires_at.isoformat() if announcement_data.expires_at else None,
        "read_by": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.announcements.insert_one(announcement_doc)
    return AnnouncementResponse(**announcement_doc)

@announcement_router.get("/", response_model=List[AnnouncementResponse])
async def get_announcements(current_user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    query = {
        "valid_from": {"$lte": now},
        "$or": [
            {"expires_at": None},
            {"expires_at": {"$gte": now}}
        ]
    }
    
    announcements = await db.announcements.find(query, {"_id": 0}).sort([("is_pinned", -1), ("created_at", -1)]).to_list(100)
    return [AnnouncementResponse(**ann) for ann in announcements]

api_router.include_router(announcement_router)

# ============= NOTIFICATION ROUTES =============
notification_router = APIRouter(prefix="/notifications", tags=["Notifications"])

@notification_router.get("/", response_model=List[NotificationResponse])
async def get_notifications(
    unread_only: bool = False,
    current_user: dict = Depends(get_current_user)
):
    query = {"recipient": current_user["id"]}
    if unread_only:
        query["is_read"] = False
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return [NotificationResponse(**notif) for notif in notifications]

@notification_router.patch("/{notification_id}/read")
async def mark_notification_read(
    notification_id: str,
    current_user: dict = Depends(get_current_user)
):
    result = await db.notifications.update_one(
        {"id": notification_id, "recipient": current_user["id"]},
        {"$set": {"is_read": True, "read_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"success": True}

api_router.include_router(notification_router)

# ============= AI ASSISTANT ROUTES =============
ai_router = APIRouter(prefix="/ai", tags=["AI Assistant"])

@ai_router.post("/chat")
async def chat_with_ai(
    message: dict,
    current_user: dict = Depends(get_current_user)
):
    user_message = message.get("message", "")
    session_id = message.get("session_id", str(uuid.uuid4()))
    
    user_context = {
        "role": current_user["role"],
        "name": current_user["name"],
        "hostel": current_user.get("hostel", "N/A")
    }
    
    response = await ai_service.get_chat_response(session_id, user_message, user_context)
    
    conversation_doc = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "session_id": session_id,
        "messages": [
            {"role": "user", "content": user_message, "timestamp": datetime.now(timezone.utc).isoformat()},
            {"role": "assistant", "content": response, "timestamp": datetime.now(timezone.utc).isoformat()}
        ],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.ai_conversations.insert_one(conversation_doc)
    
    return {"session_id": session_id, "response": response}

api_router.include_router(ai_router)

# ============= LOST & FOUND ROUTES =============
lostfound_router = APIRouter(prefix="/lost-found", tags=["Lost & Found"])

@lostfound_router.post("/", response_model=LostFoundResponse, status_code=201)
async def create_lostfound(
    item_data: LostFoundCreate,
    current_user: dict = Depends(get_current_user)
):
    item_id = str(uuid.uuid4())
    item_doc = {
        "id": item_id,
        "reporter": current_user["id"],
        "reporter_name": current_user["name"],
        "type": item_data.type,
        "item_name": item_data.item_name,
        "description": item_data.description,
        "category": item_data.category,
        "location": item_data.location.model_dump(),
        "date_reported": datetime.now(timezone.utc).isoformat(),
        "last_seen_date": item_data.last_seen_date.isoformat() if item_data.last_seen_date else None,
        "status": LostFoundStatus.OPEN,
        "media": [],
        "contact_info": item_data.contact_info.model_dump(),
        "matched_with": None,
        "claimant": None,
        "verification_verified": False,
        "verification_verified_by": None,
        "verification_verified_at": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.lost_found.insert_one(item_doc)
    return LostFoundResponse(**item_doc)

@lostfound_router.get("/", response_model=List[LostFoundResponse])
async def get_lostfound_items(
    type: Optional[str] = None,
    category: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if type:
        query["type"] = type
    if category:
        query["category"] = category
    
    items = await db.lost_found.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return [LostFoundResponse(**item) for item in items]

api_router.include_router(lostfound_router)

# ============= ANALYTICS ROUTES =============
analytics_router = APIRouter(prefix="/analytics", tags=["Analytics"])

@analytics_router.get("/dashboard")
async def get_dashboard_analytics(current_user: dict = Depends(require_role(["management"]))):
    total_issues = await db.issues.count_documents({})
    open_issues = await db.issues.count_documents({"status": {"$in": ["Reported", "Assigned", "In Progress"]}})
    resolved_issues = await db.issues.count_documents({"status": "Resolved"})
    
    pipeline = [
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}}
    ]
    by_category = await db.issues.aggregate(pipeline).to_list(10)
    
    pipeline = [
        {"$group": {"_id": "$priority", "count": {"$sum": 1}}}
    ]
    by_priority = await db.issues.aggregate(pipeline).to_list(10)
    
    return {
        "total_issues": total_issues,
        "open_issues": open_issues,
        "resolved_issues": resolved_issues,
        "by_category": by_category,
        "by_priority": by_priority
    }

api_router.include_router(analytics_router)

# Include API router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
