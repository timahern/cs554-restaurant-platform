
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { MouseEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { notificationApi } from "../api/notifications";
import type { Notification } from "../types/notification";
import { getApiError } from "../utils/reservationFormat";

import "../styles/notifications.css";

interface NotificationBellProps {
  onNavigate: (
    event: MouseEvent<HTMLAnchorElement>,
    path: string
  ) => void;
}

export default function NotificationBell({
  onNavigate,
}: NotificationBellProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(false);
  const panelId = useId();

  const location = useLocation();

  const loadNotifications = useCallback(
    async (action?: () => Promise<unknown>) => {
      if (busyRef.current) return;

      busyRef.current = true;
      setLoading(true);
      setError(null);

      try {
        if (action) {
          await action();
        }

        const result = await notificationApi.getAll();

        setNotifications(result.notifications);
        setUnreadCount(result.unreadCount);
      } catch (err) {
        setError(
          getApiError(err, "Could not update notifications.")
        );
      } finally {
        busyRef.current = false;
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    setOpen(false);
    void loadNotifications();
  }, [location.pathname, loadNotifications]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void loadNotifications();
    }, 15000);

    return () => {
      window.clearInterval(interval);
    };
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: globalThis.MouseEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const togglePanel = () => {
    if (!open) {
      void loadNotifications();
    }

    setOpen(!open);
  };

  const handleRead = async (notification: Notification) => {
    if (notification.isRead) return;

    await loadNotifications(() =>
      notificationApi.markAsRead(notification._id)
    );
  };

  const handleReadAll = async () => {
    await loadNotifications(() =>
      notificationApi.markAllAsRead()
    );
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div className="notification-container" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className="notification-bell"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={togglePanel}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          className="notification-panel"
          id={panelId}
          aria-label="Notifications"
        >
          <div className="notification-header">
            <h3>Notifications</h3>

            <button
              type="button"
              className="notification-read-all"
              disabled={unreadCount === 0 || loading}
              onClick={handleReadAll}
            >
              Mark all as read
            </button>
          </div>

          {error && (
            <div className="notification-error" role="alert">
              <p>{error}</p>

              <button
                type="button"
                onClick={() => void loadNotifications()}
                disabled={loading}
              >
                Retry
              </button>
            </div>
          )}

          {loading && notifications.length === 0 ? (
            <p className="notification-empty">
              Loading notifications...
            </p>
          ) : notifications.length === 0 ? (
            !error && (
              <p className="notification-empty">
                You have no notifications yet.
              </p>
            )
          ) : (
            <ul className="notification-list">
              {notifications.map((notification) => (
                <li key={notification._id}>
                  <button
                    type="button"
                    className={`notification-item ${
                      !notification.isRead
                        ? "notification-unread"
                        : ""
                    }`}
                    disabled={loading || notification.isRead}
                    onClick={() => handleRead(notification)}
                    aria-label={`${notification.title}${
                      notification.isRead
                        ? ", read"
                        : ", mark as read"
                    }`}
                  >
                    <div className="notification-content">
                      <strong>{notification.title}</strong>

                      <p>{notification.message}</p>

                      <time dateTime={notification.createdAt}>
                        {formatTimestamp(notification.createdAt)}
                      </time>
                    </div>

                    {!notification.isRead && (
                      <span
                        className="notification-dot"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="notification-footer">
            <Link
              to="/waitlist"
              onClick={(event) => {
                onNavigate(event, "/waitlist");

                if (!event.defaultPrevented) {
                  setOpen(false);
                }
              }}
            >
              View my waitlist
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
