// TicketRaiseFloating.js (Updated with search and select combined)

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Card,
  Form,
  Button,
  Badge,
  Spinner,
  Alert,
} from 'react-bootstrap';
import {
  FiMessageSquare,
  FiSend,
  FiUser,
  FiX,
  FiUsers,
  FiCalendar,
  FiCheck,
  FiMaximize2,
  FiMinimize2,
  FiClock,
  FiAlertCircle,
  FiCornerUpLeft,
  FiPaperclip,
  FiEye,
  FiFolder,
  FiBriefcase,
  FiSettings,
  FiDatabase,
  FiServer,
  FiFileText,
  FiTool,
  FiThumbsUp,
  FiThumbsDown,
  FiSearch,
  FiRefreshCw,
  FiArrowDown,
  FiPlus,
  FiCheckCircle,
  FiZoomIn,
  FiZoomOut,
} from 'react-icons/fi';
import { format, isToday, isYesterday } from 'date-fns';
import { List, Avatar, Badge as AntBadge, Button as AntButton, Empty, Segmented } from 'antd';
import ticketApi from '../../api/ticketRaise';
import api from '../../api';
import Swal from 'sweetalert2';
import SocketClient from '../../socket/SocketClient';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import '../../assets/css/TicketRaise.css';

// Icon mapping helper function
const getIconComponent = (iconName) => {
  const iconMap = {
    FiFolder: <FiFolder />,
    FiBriefcase: <FiBriefcase />,
    FiSettings: <FiSettings />,
    FiUsers: <FiUsers />,
    FiMessageSquare: <FiMessageSquare />,
    FiAlertCircle: <FiAlertCircle />,
    FiDatabase: <FiDatabase />,
    FiServer: <FiServer />,
    FiFileText: <FiFileText />,
    FiTool: <FiTool />,
  };
  return iconMap[iconName] || <FiFolder />;
};

// Resolve an attachment path returned by the API into a full URL
const getAttachmentUrl = (path) => `${import.meta.env.VITE_API_URL || ''}${path}`;

// The API sometimes returns `attachments` as a JSON-encoded string rather than
// an already-parsed array (longtext column, not native JSON) — normalize it.
const getReplyAttachments = (reply) => {
  const raw = reply?.attachments;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

// UserSelectWithSearch Component - Combined search and select
const UserSelectWithSearch = ({
  users,
  selectedUsers,
  onUserSelect,
  onRemoveUser,
  selectMode,
  loading,
  directChatTicket = null, // Add this
  openDirectChat = false, // Add this
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Filter users based on search term
  const filteredUsers = useMemo(() => {
    if (!searchTerm.trim()) return users;

    const searchLower = searchTerm.toLowerCase();
    return users.filter(
      (user) =>
        user?.name?.toLowerCase().includes(searchLower) ||
        user?.username?.toLowerCase().includes(searchLower) ||
        user?.email?.toLowerCase().includes(searchLower)
    );
  }, [users, searchTerm]);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Clear search when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
    }
  }, [isOpen]);

  const handleUserClick = (user) => {
    onUserSelect(user);
    if (selectMode === 'single') {
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  return (
    <div className="user-select-container" ref={dropdownRef}>
      {/* Selected Users Display */}
      {selectedUsers.length > 0 && (
        <div className="mb-3">
          <div className="d-flex flex-wrap gap-2">
            {selectedUsers.map((user) => {
              const name = user?.name || user?.username || `User ${user.id}`;
              return (
                <span key={user.id} className="user-chip">
                  <span
                    className="user-chip-avatar"
                    style={{ backgroundColor: getAvatarColor(user.id || name) }}
                  >
                    {getInitials(name)}
                  </span>
                  {name}
                  <FiX
                    size={14}
                    className="user-chip-remove"
                    onClick={() => onRemoveUser(user.id)}
                  />
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Input and Dropdown — in single mode, once someone is picked the
          search collapses (only one assignee makes sense); remove the chip to
          search again. Multiple mode always keeps it open to add more people. */}
      {(selectMode === 'multiple' || selectedUsers.length === 0) && (
        <div className="position-relative">
          <div className="user-search-group">
            <FiSearch className="user-search-icon" />
            <Form.Control
              type="text"
              placeholder={
                loading
                  ? 'Loading users...'
                  : `Search ${selectMode === 'single' ? 'user' : 'users'}...`
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => setIsOpen(true)}
              className="user-search-input"
              disabled={loading}
            />
          </div>

          {/* Dropdown Menu */}
          {isOpen && (
            <div className="user-dropdown-menu show position-absolute w-100 mt-1">
              {loading ? (
                <div className="text-center py-3">
                  <div className="spinner-border spinner-border-sm" role="status">
                    <span className="visually-hidden">Loading...</span>
                  </div>
                  <span className="ms-2">Loading users...</span>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="text-center py-3 text-muted">
                  {searchTerm ? 'No users found' : 'No users available'}
                </div>
              ) : (
                filteredUsers.map((user) => {
                  const isSelected = selectedUsers.some((u) => u.id === user.id);
                  const name = user?.name || user?.username || `User ${user.id}`;
                  return (
                    <div
                      key={user.id}
                      className={`user-dropdown-row ${isSelected ? 'active' : ''}`}
                      onClick={() => handleUserClick(user)}
                    >
                      <span
                        className="user-dropdown-avatar"
                        style={{ backgroundColor: getAvatarColor(user.id || name) }}
                      >
                        {getInitials(name)}
                      </span>
                      <div className="flex-grow-1">
                        <strong>{name}</strong>
                        <small className="d-block text-muted">{user?.email || ''}</small>
                      </div>
                      {isSelected && (
                        <span className="user-dropdown-check">
                          <FiCheck size={12} />
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* Selection Mode Indicator */}
      <small className="text-muted mt-2 d-block">
        {selectMode === 'single'
          ? selectedUsers.length > 0
            ? 'Remove the selected user to choose someone else'
            : 'Select one user from the list'
          : `Selected ${selectedUsers.length} user${selectedUsers.length !== 1 ? 's' : ''}. Type to search and select multiple.`}
      </small>
    </div>
  );
};

// Chat helpers
const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';
};

// Stable, distinguishable avatar color per person — same seed always gets the
// same color, so a user's chip and their dropdown row visually match.
const AVATAR_COLORS = [
  '#00a884',
  '#6b5ce7',
  '#e2725b',
  '#2c8ecb',
  '#d68910',
  '#c2185b',
  '#00897b',
  '#5c6bc0',
  '#8d6e63',
  '#0097a7',
];
const getAvatarColor = (seed) => {
  const str = String(seed || '');
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

// Who's "on the other side" of a ticket, from the current user's point of view —
// the assignee(s) if I raised it, otherwise the sender. Shared by the chat
// header and the sidebar ticket list so both show the same identity.
const getTicketParticipants = (ticket, users, currentUserId) => {
  if (!ticket) return [];
  const isSender = String(ticket.sender_id) === String(currentUserId);
  if (isSender) {
    const ids = Array.isArray(ticket.assigned_to) ? ticket.assigned_to.map(String) : [];
    const resolved = ids
      .map((id) => (users || []).find((u) => String(u.id) === id))
      .filter(Boolean)
      .map((u) => ({ id: u.id, name: u.name || u.username || `User ${u.id}` }));
    return resolved.length > 0 ? resolved : [{ id: 'assignee', name: 'Assignee' }];
  }
  return [{ id: ticket.sender_id, name: ticket.sender_name || 'User' }];
};

const formatParticipantsLabel = (participants) =>
  participants.length > 1
    ? `${participants[0].name} +${participants.length - 1} more`
    : participants[0]?.name || 'Ticket';

const formatDayLabel = (dateInput) => {
  const date = new Date(dateInput || new Date());
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMM dd, yyyy');
};

// TicketChatView is a top-level component (not defined inside TicketRaiseFloating)
// so its identity stays stable across parent re-renders (e.g. every poll tick).
// Otherwise React would remount it on every parent render, wiping the draft
// reply and any in-flight optimistic message.
const TicketChatView = ({
  ticket,
  replies,
  setReplies,
  currentUserId,
  currentUserName,
  onBack,
  showAcceptReject,
  onAccept,
  onReject,
  onClose,
  onDoneByReceiver,
  onMarkCompleted,
  onCompletedByReceiver,
  onReassign,
  onReagain,
  getCategoryBadge,
  getStatusBadge,
  fetchTicketReplies,
  fetchMyTickets,
  openLightbox,
  users,
}) => {
  const [localReply, setLocalReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [selectedImages, setSelectedImages] = useState([]);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const participantsRef = useRef(null);
  const [showParticipants, setShowParticipants] = useState(false);

  useEffect(() => {
    if (!showParticipants) return undefined;
    const handleClickOutside = (event) => {
      if (participantsRef.current && !participantsRef.current.contains(event.target)) {
        setShowParticipants(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showParticipants]);

  const safeReplies = Array.isArray(replies) ? replies : [];
  // This repo's ticket list API returns `ticket_status`, while the single-ticket
  // detail response uses `status` — normalize so lifecycle logic works either way.
  const ticketStatus = ticket?.status || ticket?.ticket_status;

  // WhatsApp-style header identity: show whoever is "on the other side" of
  // this ticket — the assignee(s) if I raised it, otherwise the sender.
  const headerParticipants = useMemo(
    () => getTicketParticipants(ticket, users, currentUserId),
    [ticket, users, currentUserId]
  );
  const headerTitle = formatParticipantsLabel(headerParticipants);

  const scrollToBottom = (behavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    setLocalReply('');
    setSelectedImages([]);
    setShowScrollButton(false);
    scrollToBottom('auto');
  }, [ticket?.id]);

  useEffect(() => {
    if (!showScrollButton) {
      scrollToBottom();
    }
    // Depend on the array reference (not just .length) so this also fires when
    // switching to a different ticket that coincidentally has the same reply count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeReplies]);

  const handleScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollButton(distanceFromBottom > 150);
  };

  const combinedMessages = useMemo(() => {
    const original = ticket
      ? [
          {
            id: 'original',
            isOriginal: true,
            sender_id: ticket.sender_id,
            sender_name: ticket.sender_name || currentUserName || 'User',
            created_at: ticket.created_at,
          },
        ]
      : [];
    return [...original, ...safeReplies].map((item) => ({
      ...item,
      dayLabel: formatDayLabel(item.created_at),
    }));
  }, [ticket, safeReplies, currentUserName]);

  const sendMessage = async (text, images = []) => {
    if ((!text.trim() && images.length === 0) || !ticket) return;

    const tempId = `temp-${Date.now()}`;
    const optimisticReply = {
      id: tempId,
      ticket_id: ticket.id,
      sender_id: currentUserId,
      sender_name: currentUserName || 'You',
      message: text || '[Image attached]',
      // Local object URLs so the sent images preview instantly, before the
      // server round-trip returns the real, persisted attachment paths.
      attachments: images.map((file) => URL.createObjectURL(file)),
      created_at: new Date().toISOString(),
      is_read: true,
      status: 'sending',
    };

    setReplies((prev) => [...prev, optimisticReply]);

    try {
      setSendingReply(true);
      const response = await ticketApi.sendReply({
        ticket_id: ticket.id,
        sender_id: currentUserId,
        message: text || '[Image attached]',
        images: images.length > 0 ? images : undefined,
        timestamp: optimisticReply.created_at,
      });

      if (response.success) {
        setReplies((prev) => prev.filter((r) => r.id !== tempId));
        await fetchTicketReplies(ticket.id);
        fetchMyTickets();
      } else {
        setReplies((prev) =>
          prev.map((r) => (r.id === tempId ? { ...r, status: 'failed' } : r))
        );
        Swal.fire('Error', response.message || 'Failed to send reply', 'error');
      }
    } catch (error) {
      console.error('Error sending reply:', error);
      setReplies((prev) =>
        prev.map((r) => (r.id === tempId ? { ...r, status: 'failed' } : r))
      );
      Swal.fire('Error', 'Failed to send reply', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendReply = async () => {
    const text = localReply.trim();
    if (!text && selectedImages.length === 0) {
      Swal.fire('Error', 'Please enter a message or attach an image', 'error');
      return;
    }
    if (!ticket) {
      Swal.fire('Error', 'No ticket selected', 'error');
      return;
    }
    setLocalReply('');
    const images = selectedImages;
    setSelectedImages([]);
    await sendMessage(text, images);
  };

  const handleRetry = (failedReply) => {
    setReplies((prev) => prev.filter((r) => r.id !== failedReply.id));
    sendMessage(failedReply.message, []);
  };

  const handleTextareaChange = (e) => {
    setLocalReply(e.target.value);
  };

  const addImageFiles = (files) => {
    const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
    const valid = files.filter((f) => {
      if (!f.type.startsWith('image/')) {
        Swal.fire('Invalid file', `${f.name || 'File'} is not an image.`, 'warning');
        return false;
      }
      if (f.size > MAX_SIZE) {
        Swal.fire('File too large', `${f.name || 'Image'} exceeds 2 MB limit.`, 'warning');
        return false;
      }
      return true;
    });
    if (valid.length === 0) return;
    if (selectedImages.length + valid.length > 5) {
      Swal.fire('Too many images', 'Maximum 5 images per message.', 'warning');
      return;
    }
    setSelectedImages((prev) => [...prev, ...valid]);
  };

  const handleImageSelect = (e) => {
    addImageFiles(Array.from(e.target.files || []));
    e.target.value = '';
  };

  // Lets users paste a screenshot/copied image straight into the composer (Ctrl+V),
  // like most chat apps — falls through to normal text paste when there's no image.
  const handlePaste = (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (imageFiles.length === 0) return;
    e.preventDefault();
    addImageFiles(imageFiles);
  };

  const removeImage = (index) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendReply();
    }
  };

  return (
    <div className="ticket-chat-container">
      {/* Ticket Header */}
      <div className="ticket-header p-3 border-bottom">
        <div className="d-flex justify-content-between align-items-center">
          <div className="d-flex align-items-center gap-2 min-width-0">
            <Button
              variant="outline-secondary"
              size="sm"
              className="icon-only-btn flex-shrink-0"
              onClick={onBack}
              title="Back to tickets"
            >
              <FiCornerUpLeft />
            </Button>
            <div className="min-width-0 position-relative" ref={participantsRef}>
              <div
                className={`d-flex align-items-center gap-2 ${headerParticipants.length > 1 ? 'cursor-pointer' : ''}`}
                onClick={() => headerParticipants.length > 1 && setShowParticipants((v) => !v)}
              >
                <span
                  className="chat-header-avatar flex-shrink-0"
                  style={{
                    backgroundColor: getAvatarColor(headerParticipants[0]?.id || headerTitle),
                  }}
                >
                  {getInitials(headerParticipants[0]?.name)}
                </span>
                <div className="min-width-0">
                  <div className="chat-header-title text-truncate" title={headerTitle}>
                    {headerTitle}
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    {ticket?.category && getCategoryBadge(ticket.category)}
                    {getStatusBadge(ticketStatus)}
                  </div>
                </div>
              </div>

              {showParticipants && (
                <div className="user-dropdown-menu chat-participants-menu position-absolute mt-2">
                  <div className="chat-participants-title">
                    Assigned to ({headerParticipants.length})
                  </div>
                  {headerParticipants.map((p) => (
                    <div key={p.id} className="user-dropdown-row">
                      <span
                        className="user-dropdown-avatar"
                        style={{ backgroundColor: getAvatarColor(p.id || p.name) }}
                      >
                        {getInitials(p.name)}
                      </span>
                      <div className="flex-grow-1">
                        <strong>{p.name}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div className="messages-wrapper">
        <div className="messages-container p-3" ref={messagesContainerRef} onScroll={handleScroll}>
        {combinedMessages.map((item, index) => {
          const showDayDivider =
            index === 0 || combinedMessages[index - 1].dayLabel !== item.dayLabel;

          if (item.isOriginal) {
            return (
              <React.Fragment key="original">
                {showDayDivider && (
                  <div className="chat-day-divider">
                    <span>{item.dayLabel}</span>
                  </div>
                )}
                <div className="chat-message chat-received">
                  <div className="chat-avatar" title={item.sender_name}>
                    {getInitials(item.sender_name)}
                  </div>
                  <div className="message-card mb-3">
                    <div className="message-header d-flex justify-content-between align-items-center mb-2">
                      <div className="d-flex align-items-center gap-2">
                        <FiUser size={16} className="text-muted" />
                        <strong>{item.sender_name}</strong>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        {ticket?.is_read === false && (
                          <span className="unread-indicator" title="Unread">
                            <FiEye size={12} className="text-danger" />
                          </span>
                        )}
                        <small className="text-muted">
                          {ticket?.created_at ? format(new Date(ticket.created_at), 'hh:mm a') : ''}
                        </small>
                      </div>
                    </div>
                    <div className="message-body">
                      <p className="mb-2">{ticket?.ticket_name || ticket?.title || 'No Title'}</p>

                      {ticket?.completion_date && (
                        <div className="due-date-badge d-inline-flex align-items-center mt-2 px-2 py-1 rounded bg-light text-dark">
                          <FiCalendar size={14} className="me-1" />
                          <small>
                            Due: {format(new Date(ticket.completion_date), 'MMM dd, yyyy')}
                          </small>
                        </div>
                      )}
                      {ticket?.sender_id === currentUserId &&
                        (ticketStatus === 'pending' || ticketStatus === 'in_progress') && (
                          <div className="mt-2 text-end">
                            <Button
                              variant="dark"
                              size="sm"
                              onClick={() => onClose(ticket)}
                              className="btn-fill"
                            >
                              <FiThumbsUp className="me-1" />
                              Closed
                            </Button>
                          </div>
                        )}
                      {ticket?.sender_id === currentUserId && ticketStatus === 'done_by_receiver' && (
                        <div className="mt-2 d-flex justify-content-end gap-2">
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => onMarkCompleted(ticket)}
                            title="Mark ticket as fully completed"
                          >
                            <FiCheckCircle className="me-1" />
                            Completed
                          </Button>
                          <Button
                            variant="warning"
                            size="sm"
                            onClick={() => onReagain(ticket)}
                            title="Re-raise the same ticket with a new date"
                          >
                            <FiRefreshCw className="me-1" />
                            Re-again
                          </Button>
                        </div>
                      )}
                      {ticket?.sender_id !== currentUserId &&
                        showAcceptReject &&
                        ticketStatus === 'pending' && (
                          <div className="accept-reject-container mb-3 p-3 border rounded bg-light">
                            <h6 className="mb-2">Send commitment date to complete the task:</h6>
                            <div className="gap-2">
                              <Button
                                variant="success"
                                size="sm"
                                onClick={() => onAccept(ticket)}
                                className="flex-fill"
                              >
                                <FiThumbsUp className="me-1" />
                                Accept
                              </Button>
                              <br />
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => onReject(ticket)}
                                className="flex-fill mt-2"
                              >
                                <FiThumbsDown className="me-1" />
                                Reject
                              </Button>
                            </div>
                          </div>
                        )}

                      {/* Receiver — Mark Completed */}
                      {Array.isArray(ticket?.assigned_to) &&
                        ticket.assigned_to.map(String).includes(String(currentUserId)) &&
                        String(ticket?.sender_id) !== String(currentUserId) && (
                          <>
                            {['pending', 'open', 'in_progress'].includes(ticketStatus) && (
                              <div
                                className="mt-3 p-3 border rounded"
                                style={{ backgroundColor: '#e8f5e9', borderColor: '#a8d5b5' }}
                              >
                                <h6 className="mb-2 text-success">
                                  <FiCheckCircle className="me-1" />
                                  Have you completed this task?
                                </h6>
                                <Button
                                  variant="success"
                                  size="sm"
                                  onClick={() => onCompletedByReceiver(ticket)}
                                >
                                  <FiCheckCircle className="me-1" />
                                  Mark Completed
                                </Button>
                              </div>
                            )}
                            {ticketStatus === 'done_by_receiver' && (
                              <div
                                className="mt-3 p-3 border rounded"
                                style={{ backgroundColor: '#e8f5e9', borderColor: '#a8d5b5' }}
                              >
                                <h6 className="mb-2 text-success">
                                  <FiCheckCircle className="me-1" />
                                  Finalize this ticket?
                                </h6>
                                <Button
                                  variant="success"
                                  size="sm"
                                  onClick={() => onCompletedByReceiver(ticket)}
                                >
                                  <FiCheckCircle className="me-1" />
                                  Mark Completed
                                </Button>
                              </div>
                            )}
                          </>
                        )}

                      {/* Sender — Re-assign banner after completed */}
                      {String(ticket?.sender_id) === String(currentUserId) &&
                        ticketStatus === 'completed' && (
                          <div
                            className="mt-3 p-3 border rounded"
                            style={{ backgroundColor: '#fff3cd', borderColor: '#ffc107' }}
                          >
                            <h6 className="mb-2" style={{ color: '#856404' }}>
                              <FiRefreshCw className="me-1" />
                              Not satisfied with the work?
                            </h6>
                            <Button variant="warning" size="sm" onClick={() => onReassign(ticket)}>
                              <FiRefreshCw className="me-1" />
                              Re-assign Ticket
                            </Button>
                          </div>
                        )}

                      {/* Info banner: done_by_receiver */}
                      {ticketStatus === 'done_by_receiver' && (
                        <div
                          className="mt-3 p-3 border rounded"
                          style={{ backgroundColor: '#f3e8ff', borderColor: '#c4a0e8' }}
                        >
                          <div className="d-flex align-items-center gap-2">
                            <FiCheckCircle style={{ color: '#6f42c1' }} />
                            <strong style={{ color: '#6f42c1' }}>
                              Receiver marked this as done
                              {ticket.receiver_done_by ? ` by ${ticket.receiver_done_by}` : ''}
                            </strong>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          }

          const isMine = item.sender_id == currentUserId;
          return (
            <React.Fragment key={item.id}>
              {showDayDivider && (
                <div className="chat-day-divider">
                  <span>{item.dayLabel}</span>
                </div>
              )}
              <div className={`chat-message ${isMine ? 'chat-sent' : 'chat-received'}`}>
                {!isMine && (
                  <div className="chat-avatar" title={item.sender_name}>
                    {getInitials(item.sender_name)}
                  </div>
                )}
                <div
                  className={`message-card mb-3 ${isMine ? 'message-sent' : 'message-received'} ${item.status === 'failed' ? 'message-failed' : ''}`}
                >
                  <div className="message-header d-flex justify-content-between align-items-center mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <FiUser size={14} className="text-muted" />
                      <strong>{item.sender_name || 'User'}</strong>
                      {!isMine && !item.is_read && (
                        <span className="unread-dot" title="Unread"></span>
                      )}
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {item.status === 'sending' ? (
                        <small className="text-muted" title="Sending...">
                          <FiClock size={12} />
                        </small>
                      ) : item.status === 'failed' ? (
                        <small
                          className="text-danger cursor-pointer d-flex align-items-center gap-1"
                          title="Failed to send. Click to retry."
                          onClick={() => handleRetry(item)}
                        >
                          <FiAlertCircle size={12} />
                          <FiRefreshCw size={12} />
                        </small>
                      ) : !item.is_read && !isMine ? (
                        <Badge bg="danger" pill className="me-1" style={{ fontSize: '0.65em' }}>
                          NEW
                        </Badge>
                      ) : item.is_read && item.read_at ? (
                        <small
                          className="text-success me-1"
                          title={`Read at ${format(new Date(item.read_at), 'hh:mm a')}`}
                        >
                          <FiEye size={12} />
                        </small>
                      ) : null}
                      <small className="text-muted">
                        {item.created_at ? format(new Date(item.created_at), 'hh:mm a') : ''}
                      </small>
                    </div>
                  </div>
                  <div className="message-body">
                    {['[Image attached]', '📎 [Image attached]'].includes(item.message) ? (
                      <p className="mb-0 text-muted d-flex align-items-center gap-1">
                        <FiPaperclip size={14} />
                        Image attached
                      </p>
                    ) : (
                      <p className="mb-0">{item.message || 'No message'}</p>
                    )}
                    {(() => {
                      const isTemp = String(item.id).startsWith('temp-');
                      const attachmentUrls = isTemp
                        ? item.attachments || []
                        : getReplyAttachments(item).map(getAttachmentUrl);
                      if (attachmentUrls.length === 0) return null;
                      return (
                        <div className="d-flex flex-wrap gap-2 mt-2">
                          {attachmentUrls.map((url, ai) => (
                            <img
                              key={ai}
                              src={url}
                              alt={`attachment-${ai}`}
                              className="chat-attachment-thumb"
                              onClick={() => openLightbox(url)}
                              onError={(e) => {
                                e.target.style.display = 'none';
                              }}
                            />
                          ))}
                        </div>
                      );
                    })()}
                    {item.action === 'accepted' && (
                      <div className="mt-2">
                        <Badge bg="success" className="me-2">
                          Accepted ✓
                        </Badge>
                        {item.completion_date && (
                          <small className="text-success">
                            <FiCalendar className="me-1" />
                            Due: {format(new Date(item.completion_date), 'dd/MM/yyyy')}
                          </small>
                        )}
                      </div>
                    )}
                    {item.action === 'rejected' && (
                      <Badge bg="danger" className="mt-2">
                        Rejected ✗
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
        {safeReplies.length === 0 && (
          <div className="text-center py-4">
            <FiMessageSquare size={48} className="text-muted mb-3" />
            <p className="text-muted">No replies yet. Start the conversation!</p>
          </div>
        )}
        <div ref={messagesEndRef} />
        </div>

        {showScrollButton && (
          <Button
            variant="dark"
            className="scroll-to-bottom-btn"
            onClick={() => scrollToBottom()}
            title="Scroll to latest messages"
          >
            <FiArrowDown />
          </Button>
        )}
      </div>

      {/* Reply Input */}
      <div className="reply-section p-3 border-top">
        {selectedImages.length > 0 && (
          <div className="d-flex flex-wrap gap-2 mb-2">
            {selectedImages.map((file, i) => (
              <div key={i} className="attachment-preview">
                <img src={URL.createObjectURL(file)} alt={file.name} />
                <button
                  type="button"
                  className="attachment-preview-remove"
                  onClick={() => removeImage(i)}
                  title="Remove"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          multiple
          style={{ display: 'none' }}
          onChange={handleImageSelect}
        />

        <div className="d-flex gap-2 align-items-start">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={sendingReply}
            title="Attach image (max 2 MB)"
            className="icon-only-btn"
          >
            <FiPaperclip />
          </Button>
          <div className="flex-grow-1 position-relative">
            <textarea
              rows={1}
              placeholder="Type your reply..."
              value={localReply}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              className="form-control"
              style={{ resize: 'vertical' }}
              disabled={sendingReply}
            />
          </div>
          <Button
            variant="primary"
            onClick={handleSendReply}
            disabled={sendingReply || (!localReply.trim() && selectedImages.length === 0)}
            className="icon-only-btn send-btn"
            title="Send"
          >
            {sendingReply ? <Spinner size="sm" animation="border" /> : <FiSend />}
          </Button>
        </div>
      </div>
    </div>
  );
};

const TicketRaiseFloating = ({
  notifications,
  externalOpen = false,
  externalProcessData = null,
  onModalClose = null,
  directChatTicket = null, // Add this
  openDirectChat = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTab, setActiveTab] = useState('raise');
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [completionDate, setCompletionDate] = useState(null);
  const [users, setUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [selectMode, setSelectMode] = useState('single');
  const [loading, setLoading] = useState(false);
  const [myTickets, setMyTickets] = useState([]);
  const [filteredTickets, setFilteredTickets] = useState([]);
  const [, setSeenTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketReplies, setTicketReplies] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNewNotification, setIsNewNotification] = useState(false);

  // State for categories
  const [categories, setCategories] = useState([]);
  const [rcategories, setRCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedCategoryObj, setSelectedCategoryObj] = useState(null);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all'); // 'all' or category ID
  const [, setContextType] = useState(null);
  const [contextItemId, setContextItemId] = useState(null);
  const [contextItemType, setContextItemType] = useState(null);
  const [contextStoreId, setContextStoreId] = useState(null);

  // State for accept/reject functionality
  const [showAcceptReject, setShowAcceptReject] = useState(false);
  const [, setPendingActionTicket] = useState(null);

  // Image lightbox (view + zoom) for attachments
  const [lightboxImage, setLightboxImage] = useState(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);

  const openLightbox = (url) => {
    setLightboxImage(url);
    setLightboxZoom(1);
  };
  const closeLightbox = () => {
    setLightboxImage(null);
    setLightboxZoom(1);
  };
  const zoomIn = () => setLightboxZoom((z) => Math.min(z + 0.25, 4));
  const zoomOut = () => setLightboxZoom((z) => Math.max(z - 0.25, 0.5));

  const currentUserId = localStorage.getItem('userid');
  const currentUserName = localStorage.getItem('username');

  const modalRef = useRef(null);
  const fabRef = useRef(null);
  const today = new Date();
  useEffect(() => {
    if (openDirectChat && directChatTicket && externalOpen) {
      // Set the selected ticket
      setSelectedTicket(directChatTicket);
      // Fetch replies for this ticket
      fetchTicketReplies(directChatTicket.id);
      // Mark as seen
      handleSeen(directChatTicket.id);
      // The component will automatically show chat view because selectedTicket is not null
    }
  }, [openDirectChat, directChatTicket, externalOpen]);
  // Category title and label mapping
  const getCategoryConfig = (categoryName) => {
    const configMap = {
      'Help Tickets': {
        label: 'Help Ticket Details',
        requiresAction: true,
        category_first: 'Help Tickets',
      },
      Production: {
        label: 'Sock Query Details',
        requiresAction: true,
        category_first: 'Update about Sock Availability Of:',
      },
      'Task Alert': {
        label: 'Task Alert Details',
        requiresAction: true,
        category_first: 'Task Alert',
      },
      General: { label: 'Message Details', requiresAction: false, category_first: '' },
      Support: { label: 'Message Details', requiresAction: false, category_first: '' },
    };
    return configMap[categoryName] || { label: 'Ticket Details', requiresAction: false };
  };

  // Get dynamic label for Ticket Details
  const getTicketDetailsLabel = () => {
    if (selectedCategoryObj) {
      return getCategoryConfig(selectedCategoryObj.category_name).label;
    }
    return 'Ticket Details';
  };

  // Check if category requires accept/reject.
  // DB field (requires_acceptance) takes full priority — defaults to true for all categories.
  const requiresAcceptReject = (categoryNameOrTicket) => {
    if (categoryNameOrTicket && typeof categoryNameOrTicket === 'object') {
      const cat = categoryNameOrTicket.category;
      // If DB field is explicitly false, skip accept/reject
      if (cat && cat.requires_acceptance === false) return false;
      // DB field true / null / undefined → show accept/reject (default ON)
      return true;
    }
    // Called with a plain string category name — default ON
    return true;
  };

  // Returns true if a field is marked required on the selected category (set in Category Manager).
  const isFieldRequired = (fieldName, categoryObj = selectedCategoryObj) => {
    if (!categoryObj) return false;
    const rf = categoryObj.required_fields;
    const list = Array.isArray(rf) ? rf : typeof rf === 'string' ? JSON.parse(rf || '[]') : [];
    return list.includes(fieldName);
  };

  // Update ticket title and config when category changes
  useEffect(() => {
    if (selectedCategory) {
      const selectedCat = categories.find((cat) => cat.id === selectedCategory);
      if (selectedCat) {
        setSelectedCategoryObj(selectedCat);
        getCategoryConfig(selectedCat.category_name);
      }
    }
  }, [selectedCategory, categories]);

  // Function to fetch categories
  const fetchCategories = async () => {
    try {
      setLoadingCategories(true);
      const response = await ticketApi.getTicketCategories();
      if (response.success) {
        const categoriesData = response.data || [];
        if (externalProcessData) {
          const categoriesDatafilter = categoriesData.filter(
            (category) => category.category_name == externalProcessData?.category_name
          );
          setCategories(categoriesDatafilter);
        } else {
          // Show all categories dynamically — no hardcoded name whitelist
          setCategories(categoriesData);
        }
        setRCategories(categoriesData);

        // Return the categories data so it can be used in async functions
        return categoriesData;
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    } finally {
      setLoadingCategories(false);
    }
  };

  // Fetch categories on component mount
  useEffect(() => {
    fetchCategories();
  }, []);

  // Default to the first category so the user isn't forced to pick one manually
  useEffect(() => {
    if (!selectedCategory && categories.length > 0 && !externalProcessData) {
      setSelectedCategory(categories[0].id);
    }
  }, [categories, externalProcessData]);

  // Function to calculate unread counts
  const calculateUnreadCount = (tickets) => {
    if (!tickets || !Array.isArray(tickets)) return 0;

    let totalUnread = 0;

    tickets.forEach((ticket) => {
      // Check if ticket itself is unread (status open or not read)
      if (ticket.ticket_status === 'open' || ticket.is_read === false) {
        totalUnread++;
      }

      // Check for unread replies (only from others)
      if (Array.isArray(ticket.replies)) {
        const unreadReplies = ticket.replies.filter(
          (reply) => !reply.is_read && reply.sender_id != currentUserId
        );
        totalUnread += unreadReplies.length;
      }
    });

    return totalUnread;
  };

  // Filter tickets based on selected category
  useEffect(() => {
    if (selectedCategoryFilter === 'all') {
      setFilteredTickets(myTickets);
    } else {
      const filtered = myTickets.filter(
        (ticket) =>
          ticket.category_id == selectedCategoryFilter ||
          ticket.category?.id == selectedCategoryFilter
      );
      setFilteredTickets(filtered);
    }
  }, [myTickets, selectedCategoryFilter]);

  useEffect(() => {
    if (externalOpen && externalProcessData) {
      setIsOpen(true);
      setActiveTab('raise');
      prefillFormFromProcessData(externalProcessData);
    }
    setSelectedCategory(externalProcessData?.category_name);
  }, [externalOpen, externalProcessData]);

  // Reset notification flag when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsNewNotification(false);
    }
  }, [isOpen]);

  const prefillFormFromProcessData = async (processData) => {
    try {
      // First fetch users and categories
      await Promise.all([fetchUsers(), fetchCategories()]);
      const response = await ticketApi.getTicketCategories();

      // Set ticket title with process name
      if (processData.workflow_name || processData.item_name) {
        setTicketTitle(`${processData.workflow_name || processData.item_name}`);
      }

      // Set ticket description with process details
      let description = `Details:\n`;
      description += `-  ${processData.workflow_name || processData.item_name}\n`;
      description += `-  ${processData.step_name || 'N/A'}\n`;
      description += `-  ${processData.document_name || 'N/A'}\n`;
      description += `-  ${processData.document_number || 'N/A'}\n`;
      description += `- ${processData.department || 'N/A'}\n`;
      description += `- ${processData.status || 'N/A'}\n\n`;
      description += `Please describe your query or issue regarding this process:`;

      setTicketDescription(description);

      // Set context data
      setContextType(processData.category_name || null);
      setContextItemId(processData.item_id || null);
      setContextItemType(processData.item_type || null);
      setContextStoreId(processData.store_id || null);

      // Auto-select category based on category_name from processData
      if (processData.category_name && response.data.length > 0) {
        const matchedCategory = response.data.find(
          (cat) => cat.category_name.toLowerCase() == processData.category_name.toLowerCase()
        );
        if (matchedCategory) {
          setSelectedCategory(matchedCategory.id);
          setSelectedCategoryObj(matchedCategory);
          getCategoryConfig(processData.category_name);
        }
      }

      // Auto-select the user associated with the process
      if (processData.user_id || processData.user_name) {
        const foundUser = users.find(
          (user) =>
            user.id == processData.user_id ||
            user.name === processData.user_name ||
            user.username === processData.user_name
        );

        if (foundUser) {
          setSelectedUsers([foundUser]);
        } else {
          // If user not found, try to find by email or other criteria
          const userByEmail = users.find((user) => user.email === processData.user_email);

          if (userByEmail) {
            setSelectedUsers([userByEmail]);
          } else if (users.length > 0) {
            // Default to first user if not found
            setSelectedUsers([users[0]]);
          }
        }
      }
    } catch (error) {
      console.error('Error pre-filling form:', error);
    }
  };

  useEffect(() => {
    const initializeExternalData = async () => {
      if (externalOpen && externalProcessData) {
        setIsOpen(true);
        setActiveTab('raise');

        // Wait for categories to be fetched first
        await fetchCategories();
        await fetchUsers();

        // Then prefill the form
        await prefillFormFromProcessData(externalProcessData);
      }
    };

    initializeExternalData();
  }, [externalOpen, externalProcessData]);

  // Fetch users on component mount
  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/users/employee-users');
      const allUsers = res.data.data || [];

      // Filter out current user
      const availableUsers = allUsers.filter((user) => user?.id != currentUserId);
      setUsers(availableUsers);

      // Auto-select first user for single mode
      if (availableUsers.length > 0 && selectMode === 'single' && selectedUsers.length === 0) {
        setSelectedUsers([availableUsers[0]]);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyTickets();
  }, [notifications]);

  // Fetch user's tickets
  const fetchMyTickets = async () => {
    try {
      setLoadingTickets(true);
      const response = await ticketApi.getUserTickets(currentUserId);
      if (response.success) {
        const tickets = response.data || [];
        setMyTickets(tickets);
        setFilteredTickets(tickets); // Initialize filtered tickets

        // Calculate unread count
        const newUnreadCount = calculateUnreadCount(tickets);
        setUnreadCount(newUnreadCount);

        // Set notification flag for animation
        if (newUnreadCount > 0) {
          setIsNewNotification(true);
        }

        const seenTickets = tickets.filter((ticket) => ticket.ticket_status != 'open');
        setSeenTickets(seenTickets || []);
      } else {
        setMyTickets([]);
        setFilteredTickets([]);
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error fetching tickets:', error);
      setMyTickets([]);
      setFilteredTickets([]);
      setUnreadCount(0);
    } finally {
      setLoadingTickets(false);
    }
  };

  // Fetch ticket replies. Preserves any not-yet-confirmed optimistic (temp-*)
  // reply for this same ticket so a poll tick never wipes out a message the
  // user just sent while the server hasn't caught up yet.
  const fetchTicketReplies = async (ticketId) => {
    const keepPendingTemp = (prev) =>
      prev.filter((r) => String(r.id).startsWith('temp-') && String(r.ticket_id) === String(ticketId));

    try {
      const response = await ticketApi.getTicketReplies(ticketId);
      if (response.success) {
        let replies = [];
        if (Array.isArray(response.data)) {
          replies = response.data;
        } else if (response.data && Array.isArray(response.data.replies)) {
          replies = response.data.replies;
        } else if (
          response.data &&
          response.data.data &&
          Array.isArray(response.data.data.replies)
        ) {
          replies = response.data.data.replies;
        }
        setTicketReplies((prev) => [...replies, ...keepPendingTemp(prev)]);
      } else {
        setTicketReplies((prev) => keepPendingTemp(prev));
      }
    } catch (error) {
      console.error('Error fetching replies:', error);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // The ticket list now lives in an always-visible sidebar, so fetch it
  // whenever the modal is open rather than only on a "history" tab.
  useEffect(() => {
    if (isOpen || externalOpen) {
      fetchMyTickets();
    }
  }, [isOpen, externalOpen]);

  useEffect(() => {
    if (selectedTicket) {
      fetchTicketReplies(selectedTicket.id);
      // Check if this ticket requires accept/reject — uses DB field via ticket object
      if (requiresAcceptReject(selectedTicket)) {
        setShowAcceptReject(true);
        setPendingActionTicket(selectedTicket);
      } else {
        setShowAcceptReject(false);
        setPendingActionTicket(null);
      }
    }
  }, [selectedTicket]);

  // Keep an open ticket's replies live: poll every 4s (works today with no
  // backend changes) and, if the server ever emits it, react instantly to a
  // `ticket-reply` socket push scoped to this ticket's room. Expected
  // contract for whoever wires the backend later:
  //   - client emits 'join-ticket-room' / 'leave-ticket-room' with the ticket id
  //   - server emits 'ticket-reply' to that room with
  //     { ticket_id, id, sender_id, sender_name, message, created_at, is_read, action?, completion_date? }
  useEffect(() => {
    if (!isOpen || !selectedTicket) return undefined;

    const ticketId = selectedTicket.id;
    SocketClient.emit('join-ticket-room', ticketId);

    const handleTicketReply = (reply) => {
      if (!reply || String(reply.ticket_id) !== String(ticketId)) return;
      setTicketReplies((prev) =>
        prev.some((r) => r.id === reply.id) ? prev : [...prev, reply]
      );
    };
    SocketClient.on('ticket-reply', handleTicketReply);

    const intervalId = setInterval(() => {
      fetchTicketReplies(ticketId);
    }, 4000);

    return () => {
      SocketClient.emit('leave-ticket-room', ticketId);
      SocketClient.off('ticket-reply', handleTicketReply);
      clearInterval(intervalId);
    };
  }, [isOpen, selectedTicket?.id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if SweetAlert is open
      const isSweetAlertOpen = document.querySelector('.swal2-container') !== null;

      // Don't close if SweetAlert is open
      if (isSweetAlertOpen) {
        return;
      }

      if (
        modalRef.current &&
        !modalRef.current.contains(event.target) &&
        fabRef.current &&
        !fabRef.current.contains(event.target)
      ) {
        handleModalClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleUserSelect = (user) => {
    if (selectMode === 'single') {
      setSelectedUsers([user]);
    } else {
      const isSelected = selectedUsers.find((u) => u.id === user.id);
      if (isSelected) {
        setSelectedUsers(selectedUsers.filter((u) => u.id !== user.id));
      } else {
        setSelectedUsers([...selectedUsers, user]);
      }
    }
  };

  const removeSelectedUser = (userId) => {
    setSelectedUsers(selectedUsers.filter((user) => user.id !== userId));
  };

  // Handle accept action with calendar for date selection
  const handleAccept = async (ticket) => {
    try {
      // Only prompt for a completion date when this ticket's category actually
      // requires one (Category Manager → required fields) — otherwise a plain confirm.
      const dateRequired = isFieldRequired('expectedResponseDate', ticket?.category);
      let completionDateObj = null;

      if (dateRequired) {
        const { value: selectedDate } = await Swal.fire({
          title: 'Select Completion Date',
          html: `
          <div class="date-picker-container">
            <label for="completion-date" class="form-label">Expected Completion Date</label>
            <input type="date" id="completion-date" class="form-control" min="${format(new Date(), 'yyyy-MM-dd')}" />
          </div>
        `,
          showCancelButton: true,
          confirmButtonText: 'Accept',
          cancelButtonText: 'Cancel',
          confirmButtonColor: '#28a745',
          cancelButtonColor: '#6c757d',
          preConfirm: () => {
            const dateInput = document.getElementById('completion-date');
            if (!dateInput.value) {
              Swal.showValidationMessage('Please select a completion date');
              return false;
            }
            return dateInput.value;
          },
        });
        if (!selectedDate) return;
        completionDateObj = new Date(selectedDate);
      } else {
        const confirm = await Swal.fire({
          title: 'Accept this request?',
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'Accept',
          cancelButtonText: 'Cancel',
          confirmButtonColor: '#28a745',
          cancelButtonColor: '#6c757d',
        });
        if (!confirm.isConfirmed) return;
      }

      // Send accept reply, with a completion date only if one was collected
      const replyData = {
        ticket_id: ticket.id,
        sender_id: currentUserId,
        message: completionDateObj
          ? `Request Accepted - Expected completion by ${format(completionDateObj, 'dd/MM/yyyy')}`
          : 'Request Accepted',
        action: 'accepted',
        completion_date: completionDateObj ? format(completionDateObj, 'yyyy-MM-dd') : null,
        timestamp: new Date().toISOString(),
      };

      const response = await ticketApi.sendReply(replyData);

      if (response.success) {
        // Update ticket status to in_progress and set commitment date if any
        await ticketApi.updateTicketCommitmentDate(ticket.id, {
          status: 'in_progress',
          commitment_date: completionDateObj ? format(completionDateObj, 'yyyy-MM-dd') : null,
        });

        // Refresh replies
        fetchTicketReplies(ticket.id);
        fetchMyTickets();
      }
    } catch (error) {
      console.error('Error accepting request:', error);
      Swal.fire('Error', 'Failed to accept request', 'error');
    }
  };

  // Handle reject action
  const handleReject = async (ticket) => {
    try {
      // Send reject reply
      const replyData = {
        ticket_id: ticket.id,
        sender_id: currentUserId,
        message: '❌ Request Rejected',
        action: 'rejected',
        timestamp: new Date().toISOString(),
      };

      const response = await ticketApi.sendReply(replyData);

      if (response.success) {
        // Update ticket status to rejected
        await ticketApi.updateTicketCommitmentDate(ticket.id, {
          status: 'rejected',
          commitment_date: null,
        });

        // Refresh replies
        fetchTicketReplies(ticket.id);
        fetchMyTickets();
      }
    } catch (error) {
      console.error('Error rejecting request:', error);
      Swal.fire('Error', 'Failed to reject request', 'error');
    }
  };

  const handleTicketClosed = async (ticket) => {
    await Swal.fire({
      title: 'Are you sure?',
      text: 'Do you want to close this ticket?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, close it!',
      cancelButtonText: 'No, keep open',
    }).then(async (result) => {
      if (result.isConfirmed) {
        await ticketApi.updateTicketCommitmentDate(ticket.id, {
          status: 'closed',
          commitment_date: null,
        });
        // Refresh replies
        fetchTicketReplies(ticket.id);
        fetchMyTickets();
        setSelectedTicket(null);
        setTicketReplies([]);
      }
    });
  };

  // Receiver marks ticket as done
  const handleDoneByReceiver = async (ticket) => {
    const confirm = await Swal.fire({
      title: 'Mark as Done?',
      text: 'This will notify the sender that you have completed the task.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#28a745',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, mark done',
      cancelButtonText: 'Cancel',
    });
    if (!confirm.isConfirmed) return;
    try {
      const response = await ticketApi.markDoneByReceiver(ticket.id, currentUserId);
      if (response.success) {
        await fetchTicketReplies(ticket.id);
        await fetchMyTickets();
        setSelectedTicket((prev) => (prev ? { ...prev, status: 'done_by_receiver' } : prev));
        Swal.fire('Done!', 'Ticket marked as done. Sender has been notified.', 'success');
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      Swal.fire('Error', error.message || 'Failed to mark as done', 'error');
    }
  };

  // Sender confirms ticket completed
  const handleMarkCompleted = async (ticket) => {
    const confirm = await Swal.fire({
      title: 'Mark as Completed?',
      text: 'This will close the ticket as fully completed.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#28a745',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, complete it',
      cancelButtonText: 'Cancel',
    });
    if (!confirm.isConfirmed) return;
    try {
      const response = await ticketApi.markCompleted(ticket.id);
      if (response.success) {
        await fetchMyTickets();
        setSelectedTicket(null);
        setTicketReplies([]);
        Swal.fire('Completed!', 'Ticket has been marked as completed.', 'success');
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      Swal.fire('Error', error.message || 'Failed to complete ticket', 'error');
    }
  };

  // Receiver marks ticket fully completed
  const handleCompletedByReceiver = async (ticket) => {
    const confirm = await Swal.fire({
      title: 'Mark as Completed?',
      text: 'This will close the ticket as fully completed.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#28a745',
      confirmButtonText: 'Yes, complete it',
    });
    if (!confirm.isConfirmed) return;
    try {
      const response = await ticketApi.updateTicketStatus(ticket.id, 'completed');
      if (response.success) {
        await fetchMyTickets();
        setSelectedTicket((prev) => (prev ? { ...prev, status: 'completed' } : prev));
        Swal.fire('Completed!', 'Ticket has been marked as completed.', 'success');
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      Swal.fire('Error', error.message || 'Failed to complete ticket', 'error');
    }
  };

  // Sender re-assigns after completed (not satisfied)
  const handleReassignFromChat = async (ticket) => {
    const { value: selectedDate } = await Swal.fire({
      title: 'Re-assign Ticket',
      text: 'A new linked ticket will be created. The receiver will need to work on it again.',
      html: `
        <div class="text-start">
          <label for="reassign-date" class="form-label fw-bold">New Expected Response Date</label>
          <input type="date" id="reassign-date" class="form-control" min="${format(new Date(), 'yyyy-MM-dd')}" />
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Re-assign',
      confirmButtonColor: '#fd7e14',
      preConfirm: () => {
        const v = document.getElementById('reassign-date').value;
        if (!v) {
          Swal.showValidationMessage('Please select a new expected date');
          return false;
        }
        return v;
      },
    });
    if (!selectedDate) return;
    try {
      const response = await ticketApi.reagainTicket(ticket.id, { due_date: selectedDate });
      if (response.success) {
        await fetchMyTickets();
        setSelectedTicket(null);
        setTicketReplies([]);
        Swal.fire('Re-assigned!', 'A new linked ticket has been created.', 'success');
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      Swal.fire('Error', error.message || 'Failed to re-assign ticket', 'error');
    }
  };

  // Sender re-raises same ticket with a new due date
  const handleReagain = async (ticket) => {
    const { value: selectedDate } = await Swal.fire({
      title: 'Re-raise Ticket',
      text: 'A new ticket will be created with the same details linked to this one.',
      html: `
        <div class="text-start">
          <label for="reagain-date" class="form-label fw-bold">New Expected Response Date</label>
          <input type="date" id="reagain-date" class="form-control" min="${format(new Date(), 'yyyy-MM-dd')}" />
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Re-raise',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#007bff',
      cancelButtonColor: '#6c757d',
      preConfirm: () => {
        const dateInput = document.getElementById('reagain-date');
        if (!dateInput.value) {
          Swal.showValidationMessage('Please select a new expected date');
          return false;
        }
        return dateInput.value;
      },
    });
    if (!selectedDate) return;
    try {
      const response = await ticketApi.reagainTicket(ticket.id, { due_date: selectedDate });
      if (response.success) {
        await fetchMyTickets();
        setSelectedTicket(null);
        setTicketReplies([]);
        setActiveTab('history');
        Swal.fire('Re-raised!', 'A new linked ticket has been created.', 'success');
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      Swal.fire('Error', error.message || 'Failed to re-raise ticket', 'error');
    }
  };

  const handleSubmitTicket = async () => {
    // Validation
    if (!ticketTitle.trim()) {
      Swal.fire('Error', 'Please enter ticket title', 'error');
      return;
    }

    if (selectedUsers.length === 0) {
      Swal.fire('Error', 'Please select at least one user', 'error');
      return;
    }

    if (!selectedCategory) {
      Swal.fire('Error', 'Please select a category', 'error');
      return;
    }

    if (isFieldRequired('expectedResponseDate') && !completionDate) {
      Swal.fire('Error', 'Expected Response Date is required for TAT type tickets', 'error');
      return;
    }

    try {
      setLoading(true);

      // Get selected category details
      const selectedCat = categories.find((cat) => cat.id === selectedCategory);

      // Prepare ticket data
      const ticketData = {
        title: ticketTitle,
        item_id: contextItemId || null,
        item_type: contextItemType || null,
        store_id: contextStoreId || null,
        description: ticketDescription,
        assigned_to:
          selectMode === 'single' ? [selectedUsers[0].id] : selectedUsers.map((u) => u.id),
        sender_id: currentUserId,
        category_id: selectedCategory,
        category_name: selectedCat?.category_name || '',
        category_type: selectedCat?.category_type || null,
        completion_date: completionDate ? completionDate.toISOString().split('T')[0] : null,
        due_date: completionDate ? completionDate.toISOString() : null,
        is_group_ticket: selectMode === 'multiple' ? 'GROUP' : 'SINGLE',
        status: 'pending',
        created_at: new Date().toISOString(),
      };

      // If there's external process data, include it in the description
      if (externalProcessData) {
        ticketData.description += `\n\n--- Process Reference ---\n`;
        ticketData.description += ` ${externalProcessData.workflow_name}\n`;
        ticketData.description += `${externalProcessData.document_name} (${externalProcessData.document_number})\n`;
      }

      // Call API to create ticket
      const response = await ticketApi.createTicket(ticketData);

      if (response.success) {
        resetForm();
        setActiveTab('history');
        fetchMyTickets();

        // If opened from external, close the modal
        if (externalOpen) {
          handleModalClose();
        }
      } else {
        throw new Error(response.message || 'Failed to create ticket');
      }
    } catch (error) {
      console.error('Error raising ticket:', error);
      Swal.fire('Error', error.message || 'Failed to create ticket', 'error');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTicketTitle('');
    setTicketDescription('');
    setCompletionDate(null);
    setSelectedUsers([]);
    setSelectedCategory(categories.length > 0 ? categories[0].id : null);

    // Reset to single user selection
    if (selectMode === 'multiple') {
      setSelectMode('single');
    }
  };

  const handleFabClick = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      fetchUsers(); // Refresh users when opening
      fetchCategories(); // Refresh categories when opening
      setActiveTab('raise');
      setSelectedCategoryFilter('all'); // Reset filter when opening
    }
  };

  const toggleSelectMode = () => {
    const newMode = selectMode === 'single' ? 'multiple' : 'single';
    setSelectMode(newMode);
    // Clear selection when switching modes — let the user pick, don't guess for them
    setSelectedUsers([]);
  };

  const handleModalClose = () => {
    setIsOpen(false);
    if (onModalClose) {
      onModalClose();
    }
  };

  const handleCancel = () => {
    resetForm();
    handleModalClose();
    setActiveTab('raise');
    setSelectedTicket(null);
    setTicketReplies([]);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const getStatusBadge = (status) => {
    if (status === 'done_by_receiver') {
      return <Badge style={{ backgroundColor: '#6f42c1' }}>Done — Awaiting Confirmation</Badge>;
    }
    const statusConfig = {
      pending: { variant: 'warning', text: 'Pending' },
      in_progress: { variant: 'info', text: 'In Progress' },
      resolved: { variant: 'success', text: 'Resolved' },
      completed: { variant: 'success', text: 'Completed ✓' },
      delayed: { variant: 'danger', text: 'Delayed' },
      cancelled: { variant: 'secondary', text: 'Cancelled' },
      rejected: { variant: 'danger', text: 'Rejected' },
      open: { variant: 'primary', text: 'Open' },
      closed: { variant: 'secondary', text: 'Closed' },
    };

    const config = statusConfig[status] || { variant: 'secondary', text: status || 'N/A' };
    return <Badge bg={config.variant}>{config.text}</Badge>;
  };

  const getCategoryBadge = (category) => {
    if (!category) return null;

    return (
      <Badge
        className="category-badge"
        style={{
          backgroundColor: category.color_code || '#6c757d',
          color: '#fff',
        }}
      >
        {getIconComponent(category.icon_class)}
        <span className="ms-1">{category.category_name}</span>
      </Badge>
    );
  };

  // Custom date picker input component
  const CustomDateInput = React.forwardRef(({ value, onClick }, ref) => (
    <div className="custom-date-input" onClick={onClick} ref={ref}>
      <input
        type="text"
        className="form-control"
        value={value || 'Select completion date'}
        readOnly
        placeholder="Select completion date"
      />
      <FiCalendar className="date-picker-icon" />
    </div>
  ));

  useEffect(() => {
    if (selectedTicket) {
      handleSeen(selectedTicket.id);
    }
  }, [selectedTicket]);

  const handleSeen = async (ticketId) => {
    await ticketApi.updateTicketRepliedStatus(ticketId);
    fetchMyTickets();
  };

  // Simple Category Filter Component
  const CategoryFilter = () => {
    const options = [
      { label: `All (${myTickets.length})`, value: 'all' },
      ...rcategories
        .map((category) => {
          const ticketCount = myTickets.filter(
            (ticket) => ticket.category_id == category.id || ticket.category?.id == category.id
          ).length;
          if (ticketCount === 0) return null;
          return { label: `${category.category_name} (${ticketCount})`, value: category.id };
        })
        .filter(Boolean),
    ];

    return (
      <div className="category-filter">
        <div className="category-filter-scroll">
          <Segmented
            size="small"
            value={selectedCategoryFilter === 'all' ? 'all' : selectedCategoryFilter}
            onChange={(val) => setSelectedCategoryFilter(val)}
            options={options}
            className="category-filter-segmented"
          />
        </div>
      </div>
    );
  };


  const TicketHistoryView = () => {
    const getUnreadCount = (ticket) => {
      if (!Array.isArray(ticket.replies)) return 0;
      return ticket.replies.filter(
        (reply) => !reply.is_read && String(reply.sender_id) !== String(currentUserId)
      ).length;
    };

    const hasUnreadReplies = (ticket) => {
      return getUnreadCount(ticket) > 0;
    };

    return (
      <div className="ticket-history-container">
        {/* Category Filter */}
        <CategoryFilter />

        {loadingTickets ? (
          <div className="text-center py-4">
            <Spinner animation="border" variant="primary" />
            <p className="mt-2">Loading tickets...</p>
          </div>
        ) : (
          <List
            className="ticket-antd-list"
            itemLayout="horizontal"
            dataSource={filteredTickets}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    myTickets.length === 0
                      ? 'Raise your first ticket to get started'
                      : 'No tickets in this category'
                  }
                >
                  {selectedCategoryFilter !== 'all' && (
                    <AntButton size="small" onClick={() => setSelectedCategoryFilter('all')}>
                      Show All Tickets
                    </AntButton>
                  )}
                </Empty>
              ),
            }}
            renderItem={(ticket) => {
              const unreadCount = getUnreadCount(ticket);
              const hasUnread = hasUnreadReplies(ticket);
              const ticketTitle = ticket.ticket_name || ticket.title || 'No Title';
              const participants = getTicketParticipants(ticket, users, currentUserId);
              const name = formatParticipantsLabel(participants);

              return (
                <List.Item
                  key={ticket.id}
                  onClick={() => setSelectedTicket(ticket)}
                  className={`ticket-list-row ${selectedTicket?.id === ticket.id ? 'active' : ''} ${hasUnread ? 'unread' : ''}`}
                >
                  <List.Item.Meta
                    avatar={
                      <AntBadge dot={hasUnread} offset={[-4, 28]}>
                        <Avatar
                          style={{ backgroundColor: getAvatarColor(participants[0]?.id || name) }}
                        >
                          {getInitials(participants[0]?.name)}
                        </Avatar>
                      </AntBadge>
                    }
                    title={
                      <div className="ticket-list-row-title">
                        <span className="ticket-list-row-name" title={name}>
                          {name}
                        </span>
                        <span className="ticket-list-row-time">
                          {ticket.created_at ? format(new Date(ticket.created_at), 'MMM dd') : ''}
                        </span>
                      </div>
                    }
                    description={
                      <div className="ticket-list-row-desc">
                        <span className="ticket-list-row-ticket-title" title={ticketTitle}>
                          {ticket.category && getIconComponent(ticket.category.icon_class)}{' '}
                          {ticketTitle}
                        </span>
                        {hasUnread && (
                          <AntBadge
                            count={unreadCount}
                            size="small"
                            className="ticket-list-row-unread-count"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSeen(ticket.id);
                            }}
                          />
                        )}
                      </div>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </div>
    );
  };

  // On narrow viewports the sidebar and main pane can't sit side by side, so
  // we fall back to a single-pane "list or detail" pattern (like a phone chat
  // app): this flag drives which one is visible via CSS.
  const isMobileDetailActive = Boolean(selectedTicket || activeTab === 'raise');

  return (
    <>
      {/* Floating Action Button - hidden once the modal is open (its own header
          close button takes over) so it can't overlap the modal's own buttons */}
      {!externalOpen && !isOpen && (
        <div
          ref={fabRef}
          className={`ticket-fab ${isOpen ? 'fab-open' : ''} ${isNewNotification ? 'has-notification' : ''}`}
          onClick={handleFabClick}
        >
          <div className="fab-icon">
            {isOpen ? <FiX size={24} /> : <FiMessageSquare size={24} />}
          </div>

          {/* Notification Badge */}
          {unreadCount > 0 && (
            <div className="fab-notification-badge ">{unreadCount > 99 ? '99+' : unreadCount}</div>
          )}

          {/* Pulsing dot for new notifications */}
          {isNewNotification && !isOpen && <div className="notification-pulse"></div>}
        </div>
      )}

      {/* Floating Modal */}
      {(isOpen || externalOpen) && (
        <div className={`floating-modal-overlay ${isFullscreen ? 'fullscreen' : ''}`}>
          <div
            ref={modalRef}
            className={`floating-modal-container ${isFullscreen ? 'fullscreen' : ''}`}
          >
            <Card className="floating-modal-card">
              {/* Header */}
              <Card.Header className="ticket-modal-header">
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <h5 className="mb-0 text-white">
                      <FiMessageSquare className="me-2" />
                      {selectedTicket ? 'Ticket Conversation' : 'Ticket System'}
                    </h5>
                    <small className="text-white">
                      {selectedTicket
                        ? `#${selectedTicket.ticket_number || selectedTicket.id}`
                        : externalProcessData
                          ? ` ${externalProcessData.workflow_name || externalProcessData.item_name}`
                          : 'Submit your request or issue'}
                    </small>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <Button
                      variant="link"
                      className="text-white p-1"
                      onClick={toggleFullscreen}
                      title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    >
                      {isFullscreen ? <FiMinimize2 size={18} /> : <FiMaximize2 size={18} />}
                    </Button>
                    <Button
                      variant="link"
                      className="text-white p-1"
                      onClick={handleCancel}
                      title="Close"
                    >
                      <FiX size={20} />
                    </Button>
                  </div>
                </div>
              </Card.Header>

              <div className={`ticket-split-body ${isMobileDetailActive ? 'has-detail' : ''}`}>
                {/* Sidebar: always-visible ticket list, WhatsApp-inbox style */}
                <div className="ticket-sidebar">
                  <div className="ticket-sidebar-header">
                    <div className="d-flex align-items-center gap-2">
                      <h6 className="mb-0">Tickets</h6>
                      {unreadCount > 0 && <AntBadge count={unreadCount} overflowCount={99} />}
                    </div>
                    <AntButton
                      type="primary"
                      shape="circle"
                      icon={<FiPlus />}
                      className="new-ticket-btn"
                      title="New Ticket"
                      onClick={() => {
                        setSelectedTicket(null);
                        setActiveTab('raise');
                      }}
                    />
                  </div>
                  <TicketHistoryView />
                </div>

                {/* Main pane: chat, create form, or empty state */}
                <div className="ticket-main-pane">
                  {selectedTicket ? (
                    <TicketChatView
                      ticket={selectedTicket}
                      replies={ticketReplies}
                      setReplies={setTicketReplies}
                      currentUserId={currentUserId}
                      currentUserName={currentUserName}
                      onBack={() => {
                        setSelectedTicket(null);
                        setTicketReplies([]);
                        setActiveTab('history');
                      }}
                      showAcceptReject={showAcceptReject}
                      onAccept={handleAccept}
                      onReject={handleReject}
                      onClose={handleTicketClosed}
                      onDoneByReceiver={handleDoneByReceiver}
                      onMarkCompleted={handleMarkCompleted}
                      onCompletedByReceiver={handleCompletedByReceiver}
                      onReassign={handleReassignFromChat}
                      onReagain={handleReagain}
                      getCategoryBadge={getCategoryBadge}
                      getStatusBadge={getStatusBadge}
                      fetchTicketReplies={fetchTicketReplies}
                      fetchMyTickets={fetchMyTickets}
                      openLightbox={openLightbox}
                      users={users}
                    />
                  ) : activeTab === 'raise' ? (
                    <>
                      <Card.Body className="ticket-modal-body">
                        <AntButton
                          type="text"
                          size="small"
                          icon={<FiCornerUpLeft />}
                          className="mobile-back-to-list-btn"
                          onClick={() => setActiveTab('history')}
                        >
                          Tickets
                        </AntButton>
                        {/* Category Selection for Raise Ticket */}
                        <div className="ticket-form-section">
                          <Form.Label className="fw-bold">
                            Category
                            <span className="text-danger ms-1">*</span>
                          </Form.Label>
                          {loadingCategories ? (
                            <div className="text-center py-2">
                              <Spinner size="sm" animation="border" />
                              <span className="ms-2">Loading categories...</span>
                            </div>
                          ) : categories.length === 0 ? (
                            <Alert variant="warning">
                              No categories available. Please contact administrator.
                            </Alert>
                          ) : (
                            <div className="category-chip-row mb-2">
                              {categories.map((category) => (
                                <Button
                                  key={category.id}
                                  variant={
                                    selectedCategory === category.id
                                      ? 'primary'
                                      : 'outline-secondary'
                                  }
                                  size="sm"
                                  onClick={() => setSelectedCategory(category.id)}
                                  className="category-chip-btn d-flex align-items-center gap-1 flex-shrink-0"
                                  style={{
                                    borderColor:
                                      selectedCategory === category.id
                                        ? category.color_code
                                        : undefined,
                                    backgroundColor:
                                      selectedCategory === category.id
                                        ? category.color_code
                                        : undefined,
                                  }}
                                >
                                  <span className="category-icon">
                                    {getIconComponent(category.icon_class)}
                                  </span>
                                  {category.category_name}
                                  {selectedCategory === category.id && (
                                    <FiCheck size={14} className="ms-1" />
                                  )}
                                </Button>
                              ))}
                            </div>
                          )}
                          <Form.Text className="text-muted">
                            Select the most relevant category for your ticket
                          </Form.Text>
                        </div>

                        {/* Ticket Title with Dynamic Label */}
                        <div className="ticket-form-section">
                          <Form.Label className="fw-bold">
                            {getTicketDetailsLabel()}
                            <span className="text-danger ms-1">*</span>
                          </Form.Label>
                          <Form.Control
                            type="text"
                            as="textarea"
                            rows={3}
                            placeholder={`Enter ${getTicketDetailsLabel().toLowerCase()}`}
                            value={ticketTitle}
                            onChange={(e) => setTicketTitle(e.target.value)}
                            maxLength={1000}
                            className="ticket-input"
                          />
                          <Form.Text className="text-muted">
                            Brief summary (max 1000 characters)
                          </Form.Text>
                        </div>

                        {/* User Selection Section with Search */}
                        <div className="ticket-form-section">
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <Form.Label className="fw-bold mb-0">
                              <FiUsers className="me-2" />
                              Assign To
                              <span className="text-danger ms-1">*</span>
                            </Form.Label>
                            <Button
                              variant="outline-secondary"
                              size="sm"
                              onClick={toggleSelectMode}
                              className="mode-toggle-btn"
                            >
                              {selectMode === 'single' ? (
                                <>
                                  <FiUsers className="me-1" />
                                  Multiple
                                </>
                              ) : (
                                <>
                                  <FiUser className="me-1" />
                                  Single
                                </>
                              )}
                            </Button>
                          </div>

                          {/* Combined User Selection with Search */}
                          <UserSelectWithSearch
                            users={users}
                            selectedUsers={selectedUsers}
                            onUserSelect={handleUserSelect}
                            onRemoveUser={removeSelectedUser}
                            selectMode={selectMode}
                            loading={loading}
                          />
                        </div>

                        {/* Completion Date */}
                        <div className="ticket-form-section ticket-form-section-last">
                          <Form.Label className="fw-bold">
                            <FiCalendar className="me-2" />
                            Completion Date
                          </Form.Label>
                          <DatePicker
                            selected={completionDate}
                            onChange={(date) => setCompletionDate(date)}
                            minDate={today}
                            dateFormat="dd/MM/yyyy"
                            customInput={<CustomDateInput />}
                            className="w-100"
                            wrapperClassName="w-100"
                          />
                        </div>
                      </Card.Body>

                      <Card.Footer className="ticket-modal-footer">
                        <div className="d-flex justify-content-between align-items-center">
                          <Button
                            variant="outline-secondary"
                            onClick={handleCancel}
                            disabled={loading}
                            className="cancel-btn"
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="primary"
                            onClick={handleSubmitTicket}
                            disabled={
                              loading ||
                              !ticketTitle.trim() ||
                              selectedUsers.length === 0 ||
                              !selectedCategory
                            }
                            className="submit-btn"
                          >
                            {loading ? (
                              <>
                                <span
                                  className="spinner-border spinner-border-sm me-2"
                                  role="status"
                                />
                                Raising Ticket...
                              </>
                            ) : (
                              <>
                                <FiSend className="me-2" />
                                {externalProcessData ? 'Raise Process Ticket' : 'Raise Ticket'}
                              </>
                            )}
                          </Button>
                        </div>
                      </Card.Footer>
                    </>
                  ) : (
                    <div className="ticket-empty-state">
                      <FiMessageSquare size={56} className="text-muted mb-3" />
                      <h5>Select a ticket to view the conversation</h5>
                      <p className="text-muted">or click "New Ticket" to raise a new request</p>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Attachment lightbox */}
      {lightboxImage && (
        <div className="ticket-lightbox-overlay" onClick={closeLightbox}>
          <div className="ticket-lightbox-toolbar" onClick={(e) => e.stopPropagation()}>
            <Button variant="light" size="sm" onClick={zoomOut} title="Zoom out">
              <FiZoomOut />
            </Button>
            <Button variant="light" size="sm" onClick={zoomIn} title="Zoom in">
              <FiZoomIn />
            </Button>
            <Button variant="light" size="sm" onClick={closeLightbox} title="Close">
              <FiX />
            </Button>
          </div>
          <img
            src={lightboxImage}
            alt="attachment"
            className="ticket-lightbox-image"
            style={{ transform: `scale(${lightboxZoom})` }}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};

export default TicketRaiseFloating;
