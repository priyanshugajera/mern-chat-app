import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  ArrowLeft,
  ArrowUpRight,
  Info,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Send,
  Sparkles,
  CheckCheck,
  Users,
  X,
} from "lucide-react";
import { format, isSameDay } from "date-fns";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../lib/api.js";
import Avatar from "../components/Avatar.jsx";
import ConversationItem from "../components/ConversationItem.jsx";
import MessageBubble from "../components/MessageBubble.jsx";
import UserSearchModal from "../components/UserSearchModal.jsx";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? window.location.origin : "http://localhost:5000");

function getOtherUser(conversation, currentUser) {
  return (
    conversation?.participants?.find(
      (person) => String(person._id) !== String(currentUser?._id),
    ) || conversation?.participants?.[0]
  );
}

export default function ChatPage() {
  const { user, token, logout } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [conversationSearch, setConversationSearch] = useState("");
  const [messageText, setMessageText] = useState("");
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [typingUsers, setTypingUsers] = useState({});
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef(null);
  const selectedRef = useRef(null);
  const scrollRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const composerRef = useRef(null);
  const conversationSearchRef = useRef(null);
  const processedMessageIdsRef = useRef(new Set());

  selectedRef.current = selected;

  const refreshConversations = useCallback(async () => {
    const { data } = await api.get("/chat/conversations");
    setConversations(data.conversations || []);
    setUnreadCounts(data.unreadCounts || {});
    return data.conversations || [];
  }, []);

  useEffect(() => {
    const onShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        conversationSearchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/chat/conversations")
      .then(({ data }) => {
        if (!active) return;
        const list = data.conversations || [];
        setConversations(list);
        setUnreadCounts(data.unreadCounts || {});
        if (list.length) setSelected(list[0]);
      })
      .catch((error) =>
        toast.error(
          error.response?.data?.message || "Could not load your conversations.",
        ),
      )
      .finally(() => {
        if (active) setLoadingConversations(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;
    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("connect_error", () => setSocketConnected(false));

    socket.on("message:new", (message) => {
      const messageId = String(message._id);
      if (processedMessageIdsRef.current.has(messageId)) return;
      processedMessageIdsRef.current.add(messageId);
      if (processedMessageIdsRef.current.size > 2500) {
        const oldestIds = Array.from(processedMessageIdsRef.current).slice(
          0,
          500,
        );
        oldestIds.forEach((id) => processedMessageIdsRef.current.delete(id));
      }
      const conversationId = String(
        message.conversation?._id || message.conversation,
      );
      setConversations((previous) => {
        const exists = previous.some(
          (conversation) => String(conversation._id) === conversationId,
        );
        let next = previous.map((conversation) =>
          String(conversation._id) === conversationId
            ? {
                ...conversation,
                lastMessage: message,
                lastMessageAt: message.createdAt,
              }
            : conversation,
        );
        if (!exists) {
          next = [
            {
              _id: conversationId,
              participants: [user, message.sender],
              lastMessage: message,
              lastMessageAt: message.createdAt,
              updatedAt: message.createdAt,
            },
            ...next,
          ];
        }
        return next.sort(
          (a, b) =>
            new Date(b.lastMessageAt || b.updatedAt) -
            new Date(a.lastMessageAt || a.updatedAt),
        );
      });

      if (String(selectedRef.current?._id) === conversationId) {
        setMessages((previous) =>
          previous.some((item) => String(item._id) === String(message._id))
            ? previous
            : [...previous, message],
        );
        if (
          String(message.sender?._id || message.sender) !== String(user._id)
        ) {
          socket.emit("conversation:read", { conversationId });
        }
      } else if (
        String(message.sender?._id || message.sender) !== String(user._id)
      ) {
        setUnreadCounts((previous) => ({
          ...previous,
          [conversationId]: (previous[conversationId] || 0) + 1,
        }));
      }
    });

    socket.on("message:read", ({ conversationId, userId }) => {
      setMessages((previous) =>
        previous.map((message) => {
          const messageConversationId = String(
            message.conversation?._id || message.conversation,
          );
          if (messageConversationId !== String(conversationId)) return message;
          const alreadyRead = (message.readBy || []).some(
            (person) => String(person._id || person) === String(userId),
          );
          return alreadyRead
            ? message
            : { ...message, readBy: [...(message.readBy || []), userId] };
        }),
      );
    });

    socket.on("typing:update", ({ conversationId, userId, isTyping }) => {
      setTypingUsers((previous) => ({
        ...previous,
        [`${conversationId}:${userId}`]: isTyping,
      }));
    });

    socket.on("presence:update", ({ userId, isOnline, lastSeen }) => {
      setConversations((previous) =>
        previous.map((conversation) => ({
          ...conversation,
          participants: conversation.participants.map((person) =>
            String(person._id) === String(userId)
              ? { ...person, isOnline, ...(lastSeen ? { lastSeen } : {}) }
              : person,
          ),
        })),
      );
      setSelected((previous) =>
        previous
          ? {
              ...previous,
              participants: previous.participants.map((person) =>
                String(person._id) === String(userId)
                  ? { ...person, isOnline, ...(lastSeen ? { lastSeen } : {}) }
                  : person,
              ),
            }
          : previous,
      );
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [token, user._id]);

  useEffect(() => {
    if (!selected?._id) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    const conversationId = String(selected._id);
    setMessages([]);
    setLoadingMessages(true);
    setUnreadCounts((previous) => ({ ...previous, [conversationId]: 0 }));
    socketRef.current?.emit("conversation:join", conversationId);
    api
      .get(`/chat/messages/${conversationId}`)
      .then(({ data }) => {
        if (!active) return;
        setMessages((previous) => {
          const merged = new Map(
            (data.messages || []).map((message) => [
              String(message._id),
              message,
            ]),
          );
          previous.forEach((message) => {
            const belongsToConversation =
              String(message.conversation?._id || message.conversation) ===
              conversationId;
            if (belongsToConversation) merged.set(String(message._id), message);
          });
          return Array.from(merged.values()).sort(
            (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
          );
        });
      })
      .catch((error) => {
        if (active)
          toast.error(
            error.response?.data?.message || "Could not load messages.",
          );
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    api.patch(`/chat/messages/${conversationId}/read`).catch(() => {});
    socketRef.current?.emit("conversation:read", { conversationId });
    return () => {
      active = false;
      socketRef.current?.emit("conversation:leave", conversationId);
      socketRef.current?.emit("typing:stop", { conversationId });
    };
  }, [selected?._id]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, selected?._id]);

  const filteredConversations = useMemo(() => {
    const query = conversationSearch.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) => {
      const other = getOtherUser(conversation, user);
      return `${other?.name || ""} ${other?.email || ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [conversations, conversationSearch, user]);

  const otherUser = getOtherUser(selected, user);
  const isOtherTyping =
    otherUser && typingUsers[`${selected?._id}:${otherUser._id}`];

  async function startChat(person) {
    const { data } = await api.post(`/chat/conversations/${person._id}`);
    await refreshConversations();
    setSelected(data.conversation);
    setMessages([]);
    setShowDetails(false);
    setUnreadCounts((previous) => ({
      ...previous,
      [String(data.conversation._id)]: 0,
    }));
  }

  function handleTyping(value) {
    setMessageText(value);
    if (!selected?._id || !socketRef.current) return;
    socketRef.current.emit("typing:start", {
      conversationId: String(selected._id),
    });
    window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      socketRef.current?.emit("typing:stop", {
        conversationId: String(selected._id),
      });
    }, 900);
  }

  async function sendMessage(event) {
    event?.preventDefault();
    const content = messageText.trim();
    if (!content || !selected?._id || sending) return;
    setSending(true);
    setMessageText("");
    socketRef.current?.emit("typing:stop", {
      conversationId: String(selected._id),
    });
    window.clearTimeout(typingTimeoutRef.current);
    try {
      if (socketRef.current?.connected) {
        await new Promise((resolve, reject) => {
          socketRef.current.emit(
            "message:send",
            { conversationId: String(selected._id), content },
            (response) => {
              if (response?.error) reject(new Error(response.error));
              else resolve(response?.message);
            },
          );
        });
      } else {
        const { data } = await api.post(`/chat/messages/${selected._id}`, {
          content,
        });
        setMessages((previous) =>
          previous.some((item) => String(item._id) === String(data.message._id))
            ? previous
            : [...previous, data.message],
        );
      }
      await refreshConversations().catch(() => {});
    } catch (error) {
      setMessageText(content);
      toast.error(
        error.message ||
          error.response?.data?.message ||
          "Message could not be sent.",
      );
    } finally {
      setSending(false);
      composerRef.current?.focus();
    }
  }

  function handleLogout() {
    socketRef.current?.disconnect();
    logout();
  }

  const visibleMessages = messages;

  return (
    <main
      className={`chat-app ${selected ? "has-selection" : ""} ${showDetails ? "with-details" : ""}`}
    >
      <aside className="sidebar">
        <div className="sidebar-brand-row">
          <div className="brand-lockup">
            <div className="brand-mark">
              <MessageCircle size={21} strokeWidth={2.4} />
            </div>
            <span>
              pulse<span className="brand-light">chat</span>
            </span>
          </div>
          <button
            className="icon-button sidebar-new"
            onClick={() => setShowUserSearch(true)}
            title="New conversation"
            aria-label="New conversation"
          >
            <Plus size={19} />
          </button>
        </div>

        <div className="sidebar-welcome">
          <span className="welcome-orb">
            <Sparkles size={15} />
          </span>
          <div>
            <b>Your people, one place.</b>
            <span>Good to see you, {user.name.split(" ")[0]}.</span>
          </div>
        </div>

        <div className="section-heading">
          <span>MESSAGES</span>
          <span className="section-count">
            {conversations.length.toString().padStart(2, "0")}
          </span>
        </div>
        <div className="conversation-search">
          <Search size={16} />
          <input
            ref={conversationSearchRef}
            value={conversationSearch}
            onChange={(e) => setConversationSearch(e.target.value)}
            placeholder="Search conversations"
          />
          <kbd>⌘ K</kbd>
        </div>

        <div className="conversation-list">
          {loadingConversations && (
            <div className="sidebar-loading">
              <span className="spinner" /> Loading chats…
            </div>
          )}
          {!loadingConversations && filteredConversations.length === 0 && (
            <div className="sidebar-empty">
              <div className="empty-icon">
                <Users size={19} />
              </div>
              <b>
                {conversationSearch
                  ? "No matches found"
                  : "Your inbox is quiet"}
              </b>
              <span>
                {conversationSearch
                  ? "Try another search."
                  : "Start a conversation with someone."}
              </span>
              {!conversationSearch && (
                <button onClick={() => setShowUserSearch(true)}>
                  Find people <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          )}
          {filteredConversations.map((conversation) => (
            <ConversationItem
              key={conversation._id}
              conversation={conversation}
              currentUser={user}
              active={String(selected?._id) === String(conversation._id)}
              unread={unreadCounts[String(conversation._id)] || 0}
              onClick={() => {
                setSelected(conversation);
                setShowDetails(false);
              }}
            />
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <Avatar user={user} size="md" />
            <div className="sidebar-user-copy">
              <b>{user.name}</b>
              <span>
                <i className="tiny-online" /> Active now
              </span>
            </div>
            <button
              className="icon-button logout-button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
          <div className="sidebar-foot">
            <span>
              <span
                className={`connection-dot ${socketConnected ? "connected" : ""}`}
              />{" "}
              {socketConnected ? "Live connection" : "Connecting…"}
            </span>
            <span>
              PulseChat <b>v1.0</b>
            </span>
          </div>
        </div>
      </aside>

      <section className="chat-main">
        {selected && otherUser ? (
          <>
            <header className="chat-header">
              <button
                className="icon-button mobile-back"
                onClick={() => setSelected(null)}
                aria-label="Back to conversations"
              >
                <ArrowLeft size={19} />
              </button>
              <Avatar user={otherUser} size="md" showStatus />
              <div className="chat-header-person">
                <b>{otherUser.name}</b>
                <span>
                  {otherUser.isOnline ? (
                    <>
                      <i className="tiny-online" /> Active now
                    </>
                  ) : otherUser.lastSeen ? (
                    `Last seen ${format(new Date(otherUser.lastSeen), "MMM d, h:mm a")}`
                  ) : (
                    "Offline"
                  )}
                </span>
              </div>
              <div className="header-actions">
                <button
                  className={`icon-button ${showDetails ? "selected-tool" : ""}`}
                  onClick={() => setShowDetails((value) => !value)}
                  title="Conversation details"
                  aria-label="Conversation details"
                >
                  <Info size={19} />
                </button>
                <button
                  className="icon-button"
                  onClick={() => setShowUserSearch(true)}
                  title="Start another chat"
                  aria-label="Start another chat"
                >
                  <Plus size={19} />
                </button>
              </div>
            </header>

            <div className="message-stage" ref={scrollRef}>
              <div className="message-content">
                <div className="conversation-intro">
                  <div className="intro-avatar-wrap">
                    <Avatar user={otherUser} size="xl" showStatus />
                  </div>
                  <div className="intro-name">{otherUser.name}</div>
                  <div className="intro-subtitle">
                    {otherUser.about || "Here for the good conversations."}
                  </div>
                  <div className="intro-chip">
                    <ShieldCheckIcon /> Your messages are private
                  </div>
                </div>

                {loadingMessages && (
                  <div className="messages-loading">
                    <span className="spinner" /> Loading messages…
                  </div>
                )}
                {!loadingMessages && visibleMessages.length === 0 && (
                  <div className="first-message-hint">
                    <div className="hint-sparkle">
                      <Sparkles size={15} />
                    </div>
                    <span>This is the beginning of something good.</span>
                    <b>Say hello to {otherUser.name.split(" ")[0]}.</b>
                  </div>
                )}
                {visibleMessages.map((message, index) => {
                  const previous = visibleMessages[index - 1];
                  const showDate =
                    !previous ||
                    !isSameDay(
                      new Date(previous.createdAt),
                      new Date(message.createdAt),
                    );
                  const mine =
                    String(message.sender?._id || message.sender) ===
                    String(user._id);
                  return (
                    <div key={message._id || `${message.createdAt}-${index}`}>
                      {showDate && (
                        <div className="date-divider">
                          <span>
                            {format(
                              new Date(message.createdAt),
                              "MMMM d, yyyy",
                            )}
                          </span>
                        </div>
                      )}
                      <MessageBubble
                        message={message}
                        mine={mine}
                        currentUserId={user._id}
                      />
                    </div>
                  );
                })}
                {isOtherTyping && (
                  <div className="typing-row">
                    <Avatar user={otherUser} size="xs" />
                    <div className="typing-bubble">
                      <i />
                      <i />
                      <i />
                    </div>
                    <span>{otherUser.name.split(" ")[0]} is typing</span>
                  </div>
                )}
              </div>
            </div>

            <form className="composer-wrap" onSubmit={sendMessage}>
              <div className="composer">
                <textarea
                  ref={composerRef}
                  value={messageText}
                  onChange={(event) => handleTyping(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={`Message ${otherUser.name.split(" ")[0]}…`}
                  rows={1}
                  maxLength={5000}
                  aria-label="Write a message"
                />
                <div className="composer-tools">
                  <span className="composer-hint">
                    Press <kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd>{" "}
                    for a new line
                  </span>
                  <button
                    className="send-button"
                    type="submit"
                    disabled={!messageText.trim() || sending}
                    aria-label="Send message"
                  >
                    {sending ? (
                      <span className="spinner" />
                    ) : (
                      <Send size={17} />
                    )}
                  </button>
                </div>
              </div>
              <div className="composer-caption">
                <span>
                  <LockIcon /> Messages stay between you and{" "}
                  {otherUser.name.split(" ")[0]}.
                </span>
                <span>{messageText.length}/5000</span>
              </div>
            </form>
          </>
        ) : (
          <div className="welcome-empty">
            <div className="welcome-illustration">
              <div className="illus-circle circle-a" />
              <div className="illus-circle circle-b" />
              <div className="illus-chat">
                <MessageCircle size={46} />
                <span className="illus-dot" />
              </div>
              <div className="illus-spark spark-a">✦</div>
              <div className="illus-spark spark-b">✧</div>
            </div>
            <span className="auth-kicker">A LITTLE CLOSER, EVERY DAY</span>
            <h2>
              Every good thing
              <br />
              starts with <span>hello.</span>
            </h2>
            <p>
              Pick a conversation from the side, or find someone new to connect
              with.
            </p>
            <button
              className="primary-button"
              onClick={() => setShowUserSearch(true)}
            >
              Start a conversation <ArrowUpRight size={17} />
            </button>
            <div className="empty-trust">
              <ShieldCheckIcon /> Thoughtful conversations. A little more
              connection.
            </div>
          </div>
        )}
      </section>

      {selected && showDetails && otherUser && (
        <aside className="details-panel">
          <div className="details-heading">
            <b>Contact details</b>
            <button
              className="icon-button"
              onClick={() => setShowDetails(false)}
              aria-label="Close details"
            >
              <X size={18} />
            </button>
          </div>
          <div className="details-profile">
            <Avatar user={otherUser} size="2xl" showStatus />
            <h3>{otherUser.name}</h3>
            <span>
              {otherUser.isOnline ? "Active now" : "PulseChat member"}
            </span>
          </div>
          <div className="details-section">
            <span className="details-label">EMAIL ADDRESS</span>
            <b>{otherUser.email}</b>
          </div>
          <div className="details-section">
            <span className="details-label">ABOUT</span>
            <p>{otherUser.about || "No status added yet."}</p>
          </div>
          <div className="details-note">
            <ShieldCheckIcon />
            <span>
              Your direct messages are visible only to the participants in this
              conversation.
            </span>
          </div>
        </aside>
      )}

      {showUserSearch && (
        <UserSearchModal
          onClose={() => setShowUserSearch(false)}
          onStartChat={startChat}
        />
      )}
    </main>
  );
}

function ShieldCheckIcon() {
  return (
    <span className="shield-check">
      <CheckCheck size={13} />
    </span>
  );
}
function LockIcon() {
  return (
    <span className="lock-icon">
      <LockKeyhole size={12} />
    </span>
  );
}
