// api/ticketRaise.js
import api from './index';

const ticketApi = {
  // Create new ticket
  createTicket: async (ticketData) => {
    try {
      const response = await api.post('/api/ticket-raise/tickets', ticketData);
      return response.data;
    } catch (error) {
      console.error('API Error creating ticket:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to create ticket',
      };
    }
  },

  // Get user's tickets
  getUserTickets: async (userId) => {
    try {
      const response = await api.get(`/api/ticket-raise/tickets/user/${userId}`);
      return response.data;
    } catch (error) {
      console.error('API Error fetching user tickets:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to fetch tickets',
        data: [],
      };
    }
  },

  // Get ticket by ID (with replies)
  getTicketReplies: async (ticketId) => {
    try {
      const response = await api.get(`/api/ticket-raise/tickets/${ticketId}`);
      return response.data;
    } catch (error) {
      console.error('API Error fetching ticket replies:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to fetch replies',
        data: [],
      };
    }
  },

  // Send reply. Uses multipart/form-data when images are attached, plain
  // JSON otherwise — image Files can't be serialized into a JSON body.
  sendReply: async (replyData) => {
    try {
      const hasImages = Array.isArray(replyData.images) && replyData.images.length > 0;
      let body;
      let config;

      if (hasImages) {
        const formData = new FormData();
        formData.append('sender_id', replyData.sender_id);
        formData.append('message', replyData.message);
        if (replyData.action) formData.append('action', replyData.action);
        if (replyData.completion_date) formData.append('completion_date', replyData.completion_date);
        replyData.images.forEach((file) => formData.append('images', file));
        body = formData;
        config = { headers: { 'Content-Type': 'multipart/form-data' } };
      } else {
        body = {
          sender_id: replyData.sender_id,
          message: replyData.message,
          ...(replyData.action ? { action: replyData.action } : {}),
          ...(replyData.completion_date ? { completion_date: replyData.completion_date } : {}),
        };
      }

      const response = await api.post(
        `/api/ticket-raise/tickets/${replyData.ticket_id}/replies`,
        body,
        config
      );
      return response.data;
    } catch (error) {
      console.error('API Error sending reply:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to send reply',
      };
    }
  },

  // Delete ticket
  deleteTicket: async (ticketId) => {
    try {
      const response = await api.delete(`/api/ticket-raise/tickets/${ticketId}`);
      return response.data;
    } catch (error) {
      console.error('API Error deleting ticket:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to delete ticket',
      };
    }
  },

  // Update ticket status
  updateTicketStatus: async (ticketId, status) => {
    try {
      const response = await api.put(`/api/ticket-raise/tickets/${ticketId}/status`, { status });
      return response.data;
    } catch (error) {
      console.error('API Error updating status:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to update status',
      };
    }
  },
  updateTicketCommitmentDate: async (ticketId, data) => {
    try {
      const response = await api.put(`/api/ticket-raise/tickets/${ticketId}/commitment`, data);
      return response.data;
    } catch (error) {
      console.error('API Error updating status:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to update status',
      };
    }
  },
  updateTicketRepliedStatus: async (ticketId) => {
    try {
      const response = await api.put(`/api/ticket-raise/tickets/${ticketId}/replied`, {
        status: 'seen',
      });
      return response.data;
    } catch (error) {
      console.error('API Error updating status:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to update status',
      };
    }
  },
  // Receiver marks the assigned task as done, pending sender confirmation.
  markDoneByReceiver: async (ticketId, userId) => {
    try {
      const response = await api.put(`/api/ticket-raise/tickets/${ticketId}/done-by-receiver`, {
        user_id: userId,
      });
      return response.data;
    } catch (error) {
      console.error('API Error marking done by receiver:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to mark as done',
      };
    }
  },
  // Sender (or receiver, depending on flow) confirms the ticket as fully completed.
  markCompleted: async (ticketId) => {
    try {
      const response = await api.put(`/api/ticket-raise/tickets/${ticketId}/complete`);
      return response.data;
    } catch (error) {
      console.error('API Error marking completed:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to mark as completed',
      };
    }
  },
  // Creates a new ticket linked to this one, carrying over its details with a new due date.
  reagainTicket: async (ticketId, data) => {
    try {
      const response = await api.post(`/api/ticket-raise/tickets/${ticketId}/reagain`, data);
      return response.data;
    } catch (error) {
      console.error('API Error re-raising ticket:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to re-raise ticket',
      };
    }
  },
  getTicketCategories: async () => {
    try {
      const response = await api.get('/api/ticket/categories');
      return response.data;
    } catch (error) {
      console.error('API Error fetching categories:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to fetch categories',
        data: [],
      };
    }
  },
};

export default ticketApi;
