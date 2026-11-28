import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
// react-bootstrap
import Button from 'react-bootstrap/Button';
import Dropdown from 'react-bootstrap/Dropdown';
import Form from 'react-bootstrap/Form';
import Image from 'react-bootstrap/Image';
import Nav from 'react-bootstrap/Nav';
import Stack from 'react-bootstrap/Stack';
import { Modal } from 'antd';
import BrandOverlay, { OVERLAY_MIN_MS } from '../../components/common/BrandOverlay';
// project-imports
import { handlerDrawerOpen, useGetMenuMaster } from 'api/menu';
import TicketRaiseFloating from '../../components/TicketRaise/TicketRaiseFloating';
// assets
import Img1 from 'assets/images/user/avatar-1.png';
import Img2 from 'assets/images/user/avatar-2.png';
import SocketClient from '../../socket/SocketClient';
import { useAuthContext } from '../../context/AuthContext';
import { NOTIFICATION_RIGHTS } from '../../constants/rights/notificationRights';
import api from '../../api/index';
import ScoreSpeedometer from '../../components/common/ScoreSpeedometer';
import { PROFILE_IMAGE_EVENT, profileImageUrl } from '../../components/profile/ProfilePhotoUploader';

// The identity keys every "my X" screen reads straight out of localStorage.
const SESSION_KEYS = ['authToken', 'userid', 'emp_id', 'username', 'actingForUserId', 'actingForEmpId', 'actingForName'];
const clearSession = () => SESSION_KEYS.forEach((k) => localStorage.removeItem(k));

function getUserFromToken() {
  const token = localStorage.getItem("authToken");
  if (!token) return null;

  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error("Failed to decode token:", error);
    return null;
  }
}

// Notification Alert Popup Component
const NotificationAlert = ({ notification, onClose }) => {
  return (
    <div className="notification-alert-popup">
      <div className="notification-alert-content">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h6 className="mb-0">New Notification!</h6>
          <Button
            variant="link"
            className="p-0"
            onClick={onClose}
            style={{ color: '#6c757d' }}
          >
            <i className="ph ph-x" />
          </Button>
        </div>
        <Stack direction="horizontal" gap={2}>
          <Image
            src={notification.avatar}
            className="img-radius avatar rounded-0"
            alt="notification"
            style={{ width: '30px', height: '30px' }}
          />
          <div className="flex-grow-1">
            <h6 className="mb-1 text-truncate">{notification.title}</h6>
            <p className="mb-0 text-muted small text-truncate">{notification.description}</p>
          </div>
        </Stack>
      </div>
    </div>
  );
};

// =============================|| MAIN LAYOUT - HEADER ||============================== //

export default function Header() {
  const { menuMaster } = useGetMenuMaster();
  const { userRights, logout } = useAuthContext();
  const drawerOpen = menuMaster?.isDashboardDrawerOpened;
  const navigate = useNavigate();
  const user = getUserFromToken();

  // State variables
  const [notifications, setNotifications] = useState([]);
  const [showNotificationAlert, setShowNotificationAlert] = useState(false);
  const [newNotification] = useState(null);

  const userId = user?.id;

  // My Score (speedometer) state
  const [myScore, setMyScore] = useState(0);
  const [myScoreBreakdown, setMyScoreBreakdown] = useState(null);
  const [scoreLoading, setScoreLoading] = useState(true);

  // Profile photo (profile page > Change photo); falls back to the static avatar
  // when unset or if the image fails to load. The uploader dispatches
  // PROFILE_IMAGE_EVENT so this swaps immediately without a reload.
  const [profileImage, setProfileImage] = useState(null);
  const [profileImageVersion, setProfileImageVersion] = useState(0);
  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    api
      .get(`/api/employees/user/${userId}`)
      .then((res) => {
        if (!cancelled) setProfileImage(res.data?.profile_image || null);
      })
      .catch(() => {});
    const onUpdated = (e) => {
      setProfileImage(e.detail?.profile_image || null);
      setProfileImageVersion(Date.now());
    };
    window.addEventListener(PROFILE_IMAGE_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PROFILE_IMAGE_EVENT, onUpdated);
    };
  }, [userId]);
  const avatarSrc = (() => {
    const url = profileImageUrl(profileImage);
    if (!url) return Img2;
    return profileImageVersion ? `${url}?v=${profileImageVersion}` : url;
  })();

  // Fetch "My Score" for the header speedometer - backend computes the final
  // score (all categories: O2D, Non-O2D, Checklist, Tickets), we just display it.
  useEffect(() => {
    api
      .get('/api/score/my-overall')
      .then((response) => {
        const data = response.data?.data;
        setMyScore(data?.score ?? null);
        setMyScoreBreakdown(data || null);
      })
      .catch((error) => {
        console.error('Error fetching my score:', error);
      })
      .finally(() => setScoreLoading(false));
  }, []);
  const onAvatarError = (e) => {
    // img.src is always absolute, so flag the swap instead of comparing URLs
    if (e.currentTarget.dataset.fallback) return;
    e.currentTarget.dataset.fallback = '1';
    e.currentTarget.src = Img2;
  };

  const fetchNotifications = (userId, right) => {
     const role = user?.roles[0];
    api
      .get('/api/notifications/unread', {
        params: {
          userId: userId,
          right: right || null,
          role: role || null
        }
      })
      .then(response => {
        const rawNotifications = response.data;
        const filterSender = rawNotifications.filter(notif => notif.sender_id != userId);
        // console.log('Filter sender:', filterSender);
        const formattedNotifications = filterSender.map(notification => ({
          id: notification.id,
          avatar: Img1,
          time: formatTime(notification?.createdAt),
          title: notification?.title || notification?.type,
          description: notification?.message,
          date: formatDate(notification?.createdAt),
          socketData: null,
          read: notification?.status !== 'UNREAD',
          targetRoles: null,
          type: notification?.type,
          status: notification?.status
        }));

        setNotifications(formattedNotifications);
      })
      .catch(error => {
        console.error('Error fetching notifications:', error);
      });
  }

  // Helper functions
  const formatTime = (isoString) => {
    if (!isoString) return 'Just now';
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hours ago`;
    return date.toLocaleDateString();
  }

  const formatDate = (isoString) => {
    if (!isoString) return 'Today';
    const date = new Date(isoString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString();
  }

  useEffect(() => {
    let right = null;
    if (userRights && Array.isArray(userRights)) {
      const matchedRights = userRights.filter(right =>
        Object.values(NOTIFICATION_RIGHTS).includes(right)
      );
      right = matchedRights[0] || null;
    }

    SocketClient.connect(userId, right);

    const handleNewNotification = (notification) => {

      // Skip if the notification was sent by the current user
      if (notification.sender_id === userId) {
        return;
      }
      fetchNotifications(userId, right);
      setShowNotificationAlert(true);
      setTimeout(() => setShowNotificationAlert(false), 5000);
      showBrowserNotification(notification);
    };

    SocketClient.onNotification(handleNewNotification);

    fetchNotifications(userId, right);

  }, [userId, userRights]);

  const showBrowserNotification = (notification) => {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(notification.title || 'New Notification', {
        body: notification.message,
        icon: '/notification-icon.png'
      });
    }
  };

  // Function to close the new notification popup
  const handleCloseAlert = () => {
    setShowNotificationAlert(false);
  };

  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    setProfileOpen(false);
    setLogoutOpen(true);
  };

  const confirmLogout = async () => {
    setLogoutOpen(false);
    setLoggingOut(true);
    const startedAt = Date.now();

    try {
      // Ends the session server-side (login_activity + user_panel_sessions) so
      // "Active Sessions" drops immediately instead of waiting for the 4h JWT
      // expiry. Must run before the token is cleared - it needs Authorization.
      await api.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout API call failed:', err);
    } finally {
      // A fast logout would otherwise cut to the login screen with the mark
      // half drawn, so wait out whatever is left of the animation.
      const remaining = Math.max(0, OVERLAY_MIN_MS - (Date.now() - startedAt));
      setTimeout(() => {
        // Not just the token: userid / emp_id / username / actingFor* are read straight out of
        // localStorage all over the app, and one left behind is read as the previous account.
        // logout() also flips isAuthenticated so the next login is seen as a new identity.
        clearSession();
        logout();
        navigate('/login', { replace: true });
      }, remaining);
    }
  };

  return (
    <header className="pc-header">
      <div className="header-wrapper">
        <div className="me-auto pc-mob-drp">
          <Nav className="list-unstyled">
            <Nav.Item className="pc-h-item pc-sidebar-collapse">
              <Nav.Link
                as={Link}
                to="#"
                className="pc-head-link ms-0"
                id="sidebar-hide"
                onClick={() => {
                  handlerDrawerOpen(!drawerOpen);
                }}
              >
                <i className="ph ph-list" />
              </Nav.Link>
            </Nav.Item>

            <Nav.Item className="pc-h-item pc-sidebar-popup">
              <Nav.Link as={Link} to="#" className="pc-head-link ms-0" id="mobile-collapse" onClick={() => handlerDrawerOpen(!drawerOpen)}>
                <i className="ph ph-list" />
              </Nav.Link>
            </Nav.Item>

            <Dropdown className="pc-h-item dropdown">
              <Dropdown.Toggle variant="link" className="pc-head-link arrow-none m-0 trig-drp-search" id="dropdown-search">
                <i className="ph ph-magnifying-glass" />
              </Dropdown.Toggle>
              <Dropdown.Menu className="pc-h-dropdown drp-search">
                <Form className="px-3 py-2">
                  <Form.Control type="search" placeholder="Search here. . ." className="border-0 shadow-none" />
                </Form>
              </Dropdown.Menu>
            </Dropdown>
          </Nav>
        </div>
        <div className="ms-auto">
          <Nav className="list-unstyled">
            {!scoreLoading && (
              <Nav.Item className="pc-h-item pc-mis-score">
                {/* HRMS has no performance dashboard - the profile's My Score section is the full report here */}
                <Link
                  to="/profile"
                  style={{ display: 'inline-flex', alignItems: 'center' }}
                  title={
                    myScoreBreakdown
                      ? `MIS Score: ${myScore || 0} · ${myScoreBreakdown.completed_on_time} on time, ${myScoreBreakdown.completed_late} late, ${myScoreBreakdown.delayed_pending} delayed, ${myScoreBreakdown.pending_not_due} pending - View Full Report`
                      : `MIS Score: ${myScore || 0} - View Full Report`
                  }
                >
                  <ScoreSpeedometer score={myScore || 0} />
                </Link>
              </Nav.Item>
            )}
            <Dropdown className="pc-h-item" align="end" show={profileOpen} onToggle={setProfileOpen}>
              <Dropdown.Toggle
                className="pc-heacd-licnk arrow-none me-0"
                variant="licnk"
                id="user-profile-dropdown"
                aria-haspopup="true"
                aria-expanded="false"
              >
                <Image
                  src={avatarSrc}
                  onError={onAvatarError}
                  alt={user?.name || 'user-avatar'}
                  title={user?.name || 'Guest'}
                  className="user-avatar wid-35"
                  roundedCircle
                  style={{ objectFit: 'cover' }}
                />
              </Dropdown.Toggle>

              <Dropdown.Menu className="dropdown-user-profile pc-h-dropdown p-0 overflow-hidden">
                <div className="pc-profile-head">
                  <div className="pc-profile-head-avatar">
                    <Image src={avatarSrc} onError={onAvatarError} alt="user-avatar" roundedCircle style={{ objectFit: 'cover' }} />
                  </div>
                  <div className="pc-profile-head-info">
                    <h6 title={user?.name || 'Guest'}>{user?.name || 'Guest'}</h6>
                    <span title={user?.email || ''}>{user?.email || '—'}</span>
                  </div>
                </div>

                <div className="dropdown-body">
                  <Dropdown.Item as={Link} to="/profile" className="pc-profile-item">
                    <span className="pc-profile-item-icon">
                      <i className="ph ph-user" />
                    </span>
                    <span className="pc-profile-item-label">Profile</span>
                    <i className="ph ph-caret-right pc-profile-item-caret" />
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/change-password" className="pc-profile-item">
                    <span className="pc-profile-item-icon">
                      <i className="ph ph-lock-key" />
                    </span>
                    <span className="pc-profile-item-label">Change Password</span>
                    <i className="ph ph-caret-right pc-profile-item-caret" />
                  </Dropdown.Item>
                </div>

                <div className="pc-profile-foot">
                  <Button variant="light" className="pc-profile-logout" onClick={handleLogout}>
                    <i className="ph ph-sign-out" />
                    Logout
                  </Button>
                </div>
              </Dropdown.Menu>
            </Dropdown>
          </Nav>
        </div>
      </div>

      {/* New Notification Popup */}
      {showNotificationAlert && newNotification && (
        <NotificationAlert
          notification={newNotification}
          onClose={handleCloseAlert}
        />
      )}

      <Modal
        open={logoutOpen}
        title="Log out of Murphy Lights Sales Reward?"
        okText="Log out"
        okButtonProps={{ danger: true }}
        cancelText="Stay signed in"
        onOk={confirmLogout}
        onCancel={() => setLogoutOpen(false)}
        centered
        destroyOnHidden
        width={420}
      >
        <p className="mb-0">You&apos;ll need to sign in again to get back to your dashboard.</p>
      </Modal>

      <BrandOverlay
        open={loggingOut}
        title="Signing you out"
        subtitle="Ending your session on this device."
      />

      <TicketRaiseFloating notifications={notifications} />
    </header>
  );
}