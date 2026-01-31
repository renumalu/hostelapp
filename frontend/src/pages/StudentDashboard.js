import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getIssues, createIssue, getAnnouncements } from '../utils/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { Plus, AlertCircle, Clock, CheckCircle2, LogOut, MessageSquare, Bell, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

const StudentDashboard = () => {
  const { user, logout } = useAuth();
  const [issues, setIssues] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newIssue, setNewIssue] = useState({
    title: '',
    description: '',
    category: 'Plumbing',
    priority: 'Medium',
    visibility: 'Public'
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [issuesData, announcementsData] = await Promise.all([
        getIssues(),
        getAnnouncements()
      ]);
      setIssues(issuesData);
      setAnnouncements(announcementsData);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    
    // Show instant success message
    toast.success('Issue submitted successfully!');
    setCreateDialogOpen(false);
    
    try {
      await createIssue(newIssue);
      setNewIssue({
        title: '',
        description: '',
        category: 'Plumbing',
        priority: 'Medium',
        visibility: 'Public'
      });
      fetchData();
    } catch (error) {
      toast.error('Failed to save issue, please try again');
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
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10" data-testid="dashboard-header">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Home className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Welcome, {user?.name}</h1>
              <p className="text-sm text-slate-600">{user?.hostel}-{user?.block}-{user?.room}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/student/ai-assistant">
              <Button variant="outline" size="sm" data-testid="ai-assistant-button">
                <MessageSquare className="w-4 h-4 mr-2" />
                AI Assistant
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={logout} data-testid="logout-button">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8" data-testid="student-dashboard">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Total Issues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{issues.length}</div>
            </CardContent>
          </Card>
          <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-amber-600">
                {issues.filter(i => ['Reported', 'Assigned', 'In Progress'].includes(i.status)).length}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Resolved</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">
                {issues.filter(i => i.status === 'Resolved').length}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Announcements</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-indigo-600">{announcements.length}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Issues Section */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900">My Issues</h2>
              <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-indigo-600 hover:bg-indigo-700 text-white" data-testid="create-issue-button">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Issue
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl" data-testid="create-issue-dialog">
                  <DialogHeader>
                    <DialogTitle>Report New Issue</DialogTitle>
                    <DialogDescription>Fill in the details of the issue you're facing</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreateIssue} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Title</Label>
                      <Input
                        id="title"
                        data-testid="issue-title-input"
                        placeholder="Brief description of the issue"
                        value={newIssue.title}
                        onChange={(e) => setNewIssue({ ...newIssue, title: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        data-testid="issue-description-input"
                        placeholder="Detailed description of the issue"
                        rows={4}
                        value={newIssue.description}
                        onChange={(e) => setNewIssue({ ...newIssue, description: e.target.value })}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="category">Category</Label>
                        <Select value={newIssue.category} onValueChange={(value) => setNewIssue({ ...newIssue, category: value })}>
                          <SelectTrigger data-testid="issue-category-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Plumbing">Plumbing</SelectItem>
                            <SelectItem value="Electrical">Electrical</SelectItem>
                            <SelectItem value="Cleanliness">Cleanliness</SelectItem>
                            <SelectItem value="Internet">Internet</SelectItem>
                            <SelectItem value="Furniture">Furniture</SelectItem>
                            <SelectItem value="Security">Security</SelectItem>
                            <SelectItem value="Others">Others</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="priority">Priority</Label>
                        <Select value={newIssue.priority} onValueChange={(value) => setNewIssue({ ...newIssue, priority: value })}>
                          <SelectTrigger data-testid="issue-priority-select">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                            <SelectItem value="Emergency">Emergency</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" data-testid="submit-issue-button">
                      Submit Issue
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="space-y-4">
              {issues.length === 0 ? (
                <Card className="bg-white rounded-xl border border-slate-200">
                  <CardContent className="p-12 text-center">
                    <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <p className="text-slate-600">No issues reported yet</p>
                  </CardContent>
                </Card>
              ) : (
                issues.map((issue) => (
                  <Card key={issue.id} className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all" data-testid={`issue-card-${issue.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge className={getPriorityColor(issue.priority)}>{issue.priority}</Badge>
                            <Badge className={getStatusColor(issue.status)}>{issue.status}</Badge>
                            <code className="text-xs text-slate-500 font-mono">{issue.ticket_id}</code>
                          </div>
                          <CardTitle className="text-lg font-semibold mb-1">{issue.title}</CardTitle>
                          <CardDescription>{issue.description.substring(0, 100)}...</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm text-slate-600">
                        <div className="flex items-center gap-4">
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {new Date(issue.reported_at).toLocaleDateString()}
                          </span>
                          <span>Category: {issue.category}</span>
                        </div>
                        <Link to={`/student/issues/${issue.id}`}>
                          <Button variant="outline" size="sm" data-testid={`view-issue-${issue.id}`}>View Details</Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>

          {/* Announcements Sidebar */}
          <div className="space-y-6">
            <Card className="bg-white rounded-xl border border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5" />
                  Announcements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {announcements.length === 0 ? (
                  <p className="text-sm text-slate-600">No announcements</p>
                ) : (
                  announcements.slice(0, 5).map((ann) => (
                    <div key={ann.id} className="border-b border-slate-100 last:border-0 pb-4 last:pb-0" data-testid={`announcement-${ann.id}`}>
                      <div className="flex items-start gap-2 mb-2">
                        <Badge className={ann.priority === 'Urgent' ? 'bg-red-100 text-red-700' : ann.priority === 'Important' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}>
                          {ann.priority}
                        </Badge>
                        <Badge variant="outline">{ann.category}</Badge>
                      </div>
                      <h4 className="font-semibold text-sm mb-1">{ann.title}</h4>
                      <p className="text-sm text-slate-600">{ann.description.substring(0, 80)}...</p>
                      <p className="text-xs text-slate-500 mt-2">{new Date(ann.created_at).toLocaleDateString()}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
