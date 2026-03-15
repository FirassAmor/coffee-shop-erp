package handler

import (
	"context"
	"net/http"
	"time"

	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	ws "github.com/gorilla/websocket"
	"go.uber.org/zap"
)

// AuthUseCase defines the interface for authentication operations needed by websocket.
type AuthUseCase interface {
	ValidateToken(ctx context.Context, accessToken string) (*domain.User, *security.JWTClaims, error)
}

const (
	// Time allowed to write a message to the peer.
	writeWait = 10 * time.Second

	// Time allowed to read the next pong message from the peer.
	pongWait = 60 * time.Second

	// Send pings to peer with this period. Must be less than pongWait.
	pingPeriod = (pongWait * 9) / 10

	// Maximum message size allowed from peer.
	maxMessageSize = 512
)

var upgrader = ws.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		// In production, check origin against allowed domains
		return true
	},
}

// WebSocketHandler handles WebSocket connections.
type WebSocketHandler struct {
	baseHandler
	hub  *websocket.Hub
	auth AuthUseCase
}

// NewWebSocketHandler creates a new WebSocketHandler.
func NewWebSocketHandler(hub *websocket.Hub, auth AuthUseCase, log *zap.Logger) *WebSocketHandler {
	return &WebSocketHandler{
		baseHandler: newBaseHandler(log),
		hub:         hub,
		auth:        auth,
	}
}

// HandleConnection upgrades HTTP to WebSocket and handles the connection.
func (h *WebSocketHandler) HandleConnection(c *gin.Context) {
	// Get user from context (already validated by auth middleware)
	user := c.MustGet("user").(*domain.User)

	// Upgrade connection
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		h.log.Error("failed to upgrade connection", zap.Error(err))
		return
	}

	// Create client
	client := &websocket.Client{
		ID:           uuid.New().String(),
		UserID:       user.ID,
		RestaurantID: user.RestaurantID,
		Role:         string(user.Role),
		Conn:         conn,
		Send:         make(chan []byte, 256),
		Hub:          h.hub,
	}

	// Register client with hub
	h.hub.Register(client)

	h.log.Info("websocket client connected",
		zap.String("client_id", client.ID),
		zap.String("user_id", user.ID.String()),
		zap.String("role", string(user.Role)),
	)

	// Start goroutines for reading and writing
	go h.writePump(client)
	go h.readPump(client)
}

// readPump pumps messages from the websocket connection to the hub.
func (h *WebSocketHandler) readPump(client *websocket.Client) {
	defer func() {
		h.hub.Unregister(client)
		client.Conn.Close()
	}()

	client.Conn.SetReadLimit(maxMessageSize)
	client.Conn.SetReadDeadline(time.Now().Add(pongWait)) //nolint:errcheck
	client.Conn.SetPongHandler(func(string) error {
		client.Conn.SetReadDeadline(time.Now().Add(pongWait)) //nolint:errcheck
		return nil
	})

	for {
		_, message, err := client.Conn.ReadMessage()
		if err != nil {
			if ws.IsUnexpectedCloseError(err, ws.CloseGoingAway, ws.CloseAbnormalClosure) {
				h.log.Error("websocket error", zap.Error(err))
			}
			break
		}

		// Handle incoming messages if needed
		h.handleMessage(client, message)
	}
}

// writePump pumps messages from the hub to the websocket connection.
func (h *WebSocketHandler) writePump(client *websocket.Client) {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		client.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-client.Send:
			client.Conn.SetWriteDeadline(time.Now().Add(writeWait)) //nolint:errcheck
			if !ok {
				// Hub closed the channel
				client.Conn.WriteMessage(ws.CloseMessage, []byte{}) //nolint:errcheck
				return
			}

			w, err := client.Conn.NextWriter(ws.TextMessage)
			if err != nil {
				return
			}
			w.Write(message) //nolint:errcheck

			// Add queued messages to the current write
			n := len(client.Send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})  //nolint:errcheck
				w.Write(<-client.Send) //nolint:errcheck
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			client.Conn.SetWriteDeadline(time.Now().Add(writeWait)) //nolint:errcheck
			if err := client.Conn.WriteMessage(ws.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// handleMessage handles incoming WebSocket messages.
func (h *WebSocketHandler) handleMessage(client *websocket.Client, message []byte) {
	// Parse and handle client messages
	// For now, we mainly use WebSocket for server-to-client communication
	h.log.Debug("received websocket message",
		zap.String("client_id", client.ID),
		zap.ByteString("message", message),
	)
}
