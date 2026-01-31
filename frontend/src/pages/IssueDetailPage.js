import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { ArrowLeft, Clock, MapPin, User, MessageSquare, Send } from 'lucide-react';

const IssueDetailPage = () => {
  const { issueId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    fetchIssueDetails();
  }, [issueId]);

  const fetchIssueDetails = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/issues/${issueId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch issue');
      
      const data = await response.json();
      setIssue(data);
    } catch (error) {
      toast.error('Failed to load issue details');
      navigate(-1);
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;

    setSubmittingComment(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/issues/${issueId}/comments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: comment, parent_comment: null })
      });

      if (!response.ok) throw new Error('Failed to add comment');

      toast.success('Comment added successfully');
      setComment('');
      fetchIssueDetails();
    } catch (error) {
      toast.error('Failed to add comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const getPriorityColor = (priority) => {
    const colors = {
      Emergency: 'bg-red-50 text-red-700 border-red-200',
      High: 'bg-orange-50 text-orange-700 border-orange-200',
      Medium: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      Low: 'bg-blue-50 text-blue-700 border-blue-200'
    };
    return colors[priority] || colors.Medium;
  };

  const getStatusColor = (status) => {
    const colors = {
      Reported: 'bg-slate-100 text-slate-700',
      Assigned: 'bg-blue-100 text-blue-700',
      'In Progress': 'bg-amber-100 text-amber-700',
      Resolved: 'bg-green-100 text-green-700',
      Closed: 'bg-gray-100 text-gray-700'
    };
    return colors[status] || colors.Reported;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-600">Loading issue details...</p>
        </div>
      </div>
    );
  }

  if (!issue) return null;

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mb-2">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Issue Details */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
              <CardHeader>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Badge className={getPriorityColor(issue.priority)}>{issue.priority}</Badge>
                    <Badge className={getStatusColor(issue.status)}>{issue.status}</Badge>
                    <code className="text-xs text-slate-500 font-mono">{issue.ticket_id}</code>
                  </div>
                </div>
                <CardTitle className="text-2xl font-bold mb-2">{issue.title}</CardTitle>
                <p className="text-slate-600">{issue.description}</p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2 text-slate-600">
                      <User className="w-4 h-4" />
                      <span>Reporter: {issue.reporter_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-600">
                      <Clock className="w-4 h-4" />
                      <span>Reported: {new Date(issue.reported_at).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-600">
                      <MapPin className="w-4 h-4" />
                      <span>Location: {issue.location.hostel} - {issue.location.block} - {issue.location.room}</span>
                    </div>
                    <div className="text-slate-600">
                      <span>Category: {issue.category}</span>
                    </div>
                  </div>

                  {/* Status History */}
                  {issue.status_history && issue.status_history.length > 0 && (
                    <div className="mt-6 pt-6 border-t border-slate-200">
                      <h3 className="font-semibold text-lg mb-4">Status History</h3>
                      <div className="space-y-3">
                        {issue.status_history.map((history, index) => (
                          <div key={index} className="flex items-start gap-3 text-sm">
                            <div className="w-2 h-2 bg-indigo-600 rounded-full mt-1.5"></div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{history.updated_by_name}</span>
                                <span className="text-slate-500">changed status to</span>
                                <Badge className={getStatusColor(history.new_status)} variant="outline">
                                  {history.new_status}
                                </Badge>
                              </div>
                              {history.remarks && (
                                <p className="text-slate-600 mt-1">{history.remarks}</p>
                              )}
                              <span className="text-xs text-slate-500">
                                {new Date(history.timestamp).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Comments Section */}
            <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Comments ({issue.comments?.length || 0})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Existing Comments */}
                <div className="space-y-4 mb-6">
                  {issue.comments && issue.comments.length > 0 ? (
                    issue.comments.map((comment) => (
                      <div key={comment.id} className="border-b border-slate-100 pb-4 last:border-0">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                            <User className="w-4 h-4 text-indigo-600" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">{comment.user_name}</span>
                              <Badge variant="outline" className="text-xs">{comment.user_role}</Badge>
                              <span className="text-xs text-slate-500">
                                {new Date(comment.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-slate-700 text-sm">{comment.text}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 text-sm text-center py-4">No comments yet</p>
                  )}
                </div>

                {/* Add Comment Form */}
                <form onSubmit={handleAddComment} className="space-y-3">
                  <Textarea
                    placeholder="Add a comment..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                  <Button 
                    type="submit" 
                    disabled={submittingComment || !comment.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700"
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {submittingComment ? 'Posting...' : 'Post Comment'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* AI Predictions */}
            {issue.ai_predictions && (
              <Card className="bg-gradient-to-br from-indigo-50 to-purple-50 border-indigo-200">
                <CardHeader>
                  <CardTitle className="text-lg">AI Insights</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div>
                    <span className="text-slate-600">Predicted Category:</span>
                    <p className="font-medium">{issue.ai_predictions.category}</p>
                  </div>
                  <div>
                    <span className="text-slate-600">Predicted Priority:</span>
                    <p className="font-medium">{issue.ai_predictions.priority}</p>
                  </div>
                  <div>
                    <span className="text-slate-600">Confidence:</span>
                    <p className="font-medium">{(issue.ai_predictions.confidence_score * 100).toFixed(0)}%</p>
                  </div>
                  {issue.ai_predictions.estimated_resolution_hours && (
                    <div>
                      <span className="text-slate-600">Est. Resolution:</span>
                      <p className="font-medium">{issue.ai_predictions.estimated_resolution_hours}h</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Issue Info */}
            <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">Issue Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <span className="text-slate-600">Visibility:</span>
                  <p className="font-medium">{issue.visibility}</p>
                </div>
                <div>
                  <span className="text-slate-600">Views:</span>
                  <p className="font-medium">{issue.views}</p>
                </div>
                {issue.assigned_to_name && (
                  <div>
                    <span className="text-slate-600">Assigned To:</span>
                    <p className="font-medium">{issue.assigned_to_name}</p>
                  </div>
                )}
                {issue.closed_at && (
                  <div>
                    <span className="text-slate-600">Closed At:</span>
                    <p className="font-medium">{new Date(issue.closed_at).toLocaleString()}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IssueDetailPage;
