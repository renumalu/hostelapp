import axios from 'axios';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Issues
export const createIssue = async (issueData) => {
  const response = await axios.post(`${API_URL}/issues/`, issueData, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const getIssues = async (filters = {}) => {
  const params = new URLSearchParams(filters);
  const response = await axios.get(`${API_URL}/issues/?${params}`, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const getIssue = async (id) => {
  const response = await axios.get(`${API_URL}/issues/${id}`, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const updateIssueStatus = async (id, updateData) => {
  const response = await axios.patch(`${API_URL}/issues/${id}/status`, updateData, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const addComment = async (issueId, commentData) => {
  const response = await axios.post(`${API_URL}/issues/${issueId}/comments`, commentData, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const uploadIssueMedia = async (issueId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axios.post(`${API_URL}/issues/${issueId}/upload`, formData, {
    headers: {
      ...getAuthHeader(),
      'Content-Type': 'multipart/form-data'
    }
  });
  return response.data;
};

// Announcements
export const getAnnouncements = async () => {
  const response = await axios.get(`${API_URL}/announcements/`, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const createAnnouncement = async (announcementData) => {
  const response = await axios.post(`${API_URL}/announcements/`, announcementData, {
    headers: getAuthHeader()
  });
  return response.data;
};

// Notifications
export const getNotifications = async (unreadOnly = false) => {
  const response = await axios.get(`${API_URL}/notifications/?unread_only=${unreadOnly}`, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await axios.patch(`${API_URL}/notifications/${id}/read`, {}, {
    headers: getAuthHeader()
  });
  return response.data;
};

// AI Chat
export const chatWithAI = async (message, sessionId) => {
  const response = await axios.post(`${API_URL}/ai/chat`, {
    message,
    session_id: sessionId
  }, {
    headers: getAuthHeader()
  });
  return response.data;
};

// Lost & Found
export const createLostFoundItem = async (itemData) => {
  const response = await axios.post(`${API_URL}/lost-found/`, itemData, {
    headers: getAuthHeader()
  });
  return response.data;
};

export const getLostFoundItems = async (filters = {}) => {
  const params = new URLSearchParams(filters);
  const response = await axios.get(`${API_URL}/lost-found/?${params}`, {
    headers: getAuthHeader()
  });
  return response.data;
};

// Analytics
export const getDashboardAnalytics = async () => {
  const response = await axios.get(`${API_URL}/analytics/dashboard`, {
    headers: getAuthHeader()
  });
  return response.data;
};
