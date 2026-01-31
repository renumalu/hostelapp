import os
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage
from typing import Optional, List, Dict
import json

load_dotenv()

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

class AIService:
    def __init__(self):
        self.api_key = EMERGENT_LLM_KEY
        
    async def get_chat_response(self, session_id: str, user_message: str, user_context: dict, message_history: List[Dict] = None) -> str:
        try:
            system_message = f"""You are a helpful AI assistant for a Hostel Management System. 
Your role is to help users with their queries about hostel issues, facilities, and procedures.

User Context:
- Role: {user_context.get('role', 'unknown')}
- Name: {user_context.get('name', 'User')}
- Hostel: {user_context.get('hostel', 'N/A')}

Guidelines:
- Be friendly, concise, and helpful
- If asked about reporting issues, guide them to use the "Create Issue" feature
- For urgent matters (plumbing leaks, electrical hazards), emphasize using "Emergency" priority
- Provide information about common hostel procedures
- If you don't know something specific, admit it and suggest contacting management
"""

            chat = LlmChat(
                api_key=self.api_key,
                session_id=session_id,
                system_message=system_message
            )
            
            chat.with_model("anthropic", "claude-sonnet-4-20250514")
            
            message = UserMessage(text=user_message)
            response = await chat.send_message(message)
            
            return response
            
        except Exception as e:
            print(f"AI Service Error: {str(e)}")
            return "I apologize, but I'm having trouble processing your request right now. Please try again or contact the hostel management directly."

    async def predict_issue_category(self, title: str, description: str) -> dict:
        try:
            system_message = """You are an AI that classifies hostel maintenance issues.
Analyze the issue and respond ONLY with a JSON object containing:
{
    "category": "<one of: Plumbing, Electrical, Cleanliness, Internet, Furniture, Security, Others>",
    "priority": "<one of: Low, Medium, High, Emergency>",
    "confidence": <float between 0 and 1>,
    "estimated_hours": <estimated resolution time in hours>
}"""

            chat = LlmChat(
                api_key=self.api_key,
                session_id=f"classify-{hash(title)}",
                system_message=system_message
            )
            
            chat.with_model("anthropic", "claude-sonnet-4-20250514")
            
            message = UserMessage(text=f"Title: {title}\nDescription: {description}")
            response = await chat.send_message(message)
            
            try:
                response_clean = response.strip()
                if response_clean.startswith("```json"):
                    response_clean = response_clean[7:]
                if response_clean.endswith("```"):
                    response_clean = response_clean[:-3]
                response_clean = response_clean.strip()
                
                result = json.loads(response_clean)
                return result
            except:
                return {
                    "category": "Others",
                    "priority": "Medium",
                    "confidence": 0.5,
                    "estimated_hours": 24
                }
                
        except Exception as e:
            print(f"AI Prediction Error: {str(e)}")
            return {
                "category": "Others",
                "priority": "Medium",
                "confidence": 0.0,
                "estimated_hours": 24
            }

ai_service = AIService()
