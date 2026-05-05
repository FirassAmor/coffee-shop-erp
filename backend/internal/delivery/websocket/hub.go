// Package websocket provides WebSocket functionality for real-time updates.
package websocket

import (
	"encoding/json"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"go.uber.org/zap"
)

// MessageType represents the type of WebSocket message.
type MessageType string

const (
	// Message types
	MessageTypeOrderCreated        MessageType = "order.created"
	MessageTypeOrderUpdated        MessageType = "order.updated"
	MessageTypeOrderStatusChanged  MessageType = "order.status_changed"
	MessageTypeItemStatusChanged   MessageType = "item.status_changed"
	MessageTypeTableStatusChanged  MessageType = "table.status_changed"
	MessageTypeStockUpdated        MessageType = "stock.updated"
	MessageTypeNotificationCreated MessageType = "notification.created"
	MessageTypeNotificationRead    MessageType = "notification.read"
	MessageTypeBillRequested       MessageType = "bill_requested"
	MessageTypeBillAcknowledged    MessageType = "bill_acknowledged"
	MessageTypeWaiterRequested     MessageType = "waiter.requested"
	MessageTypeWaiterAcknowledged  MessageType = "waiter.acknowledged"
	MessageTypePing                MessageType = "ping"
	MessageTypePong                MessageType = "pong"
)

// Message represents a WebSocket message.
type Message struct {
	Type      MessageType     `json:"type"`
	Payload   json.RawMessage `json:"payload"`
	Timestamp time.Time       `json:"timestamp"`
}

// Client represents a WebSocket client connection.
type Client struct {
	ID           string
	UserID       uuid.UUID
	RestaurantID *uuid.UUID
	Role         string
	Conn         *websocket.Conn
	Send         chan []byte
	Hub          *Hub
}

// Hub maintains the set of active clients and broadcasts messages.
type Hub struct {
	// Registered clients by restaurant ID
	clients map[string]map[*Client]bool

	// All clients by ID
	clientsByID map[string]*Client

	// Inbound messages from clients
	broadcast chan *BroadcastMessage

	// Register requests from clients
	register chan *Client

	// Unregister requests from clients
	unregister chan *Client

	// Shutdown channel
	shutdown chan struct{}

	// Heartbeat ticker (30-second ping to keep connections alive)
	pingTicker *time.Ticker

	// Logger
	log *zap.Logger

	// Mutex for thread-safe access
	mu sync.RWMutex
}

// BroadcastMessage represents a message to be broadcast.
type BroadcastMessage struct {
	RestaurantID  string
	Message       []byte
	ExcludeClient *Client
}

// NewHub creates a new Hub.
func NewHub(log *zap.Logger) *Hub {
	return &Hub{
		clients:     make(map[string]map[*Client]bool),
		clientsByID: make(map[string]*Client),
		broadcast:   make(chan *BroadcastMessage, 256),
		register:    make(chan *Client),
		unregister:  make(chan *Client),
		shutdown:    make(chan struct{}),
		pingTicker:  time.NewTicker(30 * time.Second),
		log:         log,
	}
}

// Run starts the hub's main loop.
func (h *Hub) Run() {
	defer h.pingTicker.Stop()

	for {
		select {
		case <-h.shutdown:
			h.log.Info("shutting down websocket hub")
			h.closeAllClients()
			return

		case client := <-h.register:
			h.registerClient(client)

		case client := <-h.unregister:
			h.unregisterClient(client)

		case message := <-h.broadcast:
			h.broadcastMessage(message)

		case <-h.pingTicker.C:
			h.pingAllClients()
		}
	}
}

// pingAllClients sends a ping message to every connected client to keep connections alive.
func (h *Hub) pingAllClients() {
	pingMsg := Message{
		Type:      MessageTypePing,
		Payload:   json.RawMessage(`{}`),
		Timestamp: time.Now().UTC(),
	}

	msgBytes, err := json.Marshal(pingMsg)
	if err != nil {
		h.log.Error("failed to marshal ping message", zap.Error(err))
		return
	}

	h.mu.RLock()
	defer h.mu.RUnlock()

	for _, clients := range h.clients {
		for client := range clients {
			select {
			case client.Send <- msgBytes:
			default:
				go func(c *Client) {
					h.unregister <- c
				}(client)
			}
		}
	}
}

// Shutdown gracefully shuts down the hub.
func (h *Hub) Shutdown() {
	close(h.shutdown)
}

// Register adds a client to the hub.
func (h *Hub) Register(client *Client) {
	h.register <- client
}

// Unregister removes a client from the hub.
func (h *Hub) Unregister(client *Client) {
	h.unregister <- client
}

// Broadcast sends a message to all clients in a restaurant.
func (h *Hub) Broadcast(restaurantID string, messageType MessageType, payload interface{}) {
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		h.log.Error("failed to marshal broadcast payload", zap.Error(err))
		return
	}

	msg := Message{
		Type:      messageType,
		Payload:   payloadBytes,
		Timestamp: time.Now().UTC(),
	}

	msgBytes, err := json.Marshal(msg)
	if err != nil {
		h.log.Error("failed to marshal broadcast message", zap.Error(err))
		return
	}

	h.broadcast <- &BroadcastMessage{
		RestaurantID: restaurantID,
		Message:      msgBytes,
	}
}

// BroadcastToAll sends a message to all connected clients.
func (h *Hub) BroadcastToAll(messageType MessageType, payload interface{}) {
	h.Broadcast("*", messageType, payload)
}

// SendToClient sends a message to a specific client.
func (h *Hub) SendToClient(clientID string, messageType MessageType, payload interface{}) {
	h.mu.RLock()
	client, exists := h.clientsByID[clientID]
	h.mu.RUnlock()

	if !exists {
		return
	}

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		h.log.Error("failed to marshal client payload", zap.Error(err))
		return
	}

	msg := Message{
		Type:      messageType,
		Payload:   payloadBytes,
		Timestamp: time.Now().UTC(),
	}

	msgBytes, err := json.Marshal(msg)
	if err != nil {
		h.log.Error("failed to marshal client message", zap.Error(err))
		return
	}

	select {
	case client.Send <- msgBytes:
	default:
		h.unregisterClient(client)
	}
}

// SendToUser sends a message to all connections of a specific user in a restaurant.
func (h *Hub) SendToUser(restaurantID string, userID uuid.UUID, messageType MessageType, payload interface{}) {
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		h.log.Error("failed to marshal user payload", zap.Error(err))
		return
	}

	msg := Message{
		Type:      messageType,
		Payload:   payloadBytes,
		Timestamp: time.Now().UTC(),
	}

	msgBytes, err := json.Marshal(msg)
	if err != nil {
		h.log.Error("failed to marshal user message", zap.Error(err))
		return
	}

	h.mu.RLock()
	defer h.mu.RUnlock()

	clients, ok := h.clients[restaurantID]
	if !ok {
		return
	}

	for client := range clients {
		if client.UserID == userID {
			select {
			case client.Send <- msgBytes:
			default:
				go func(c *Client) {
					h.unregister <- c
				}(client)
			}
		}
	}
}

// BroadcastToRoles sends a message to all clients in a restaurant whose role matches any in the list.
func (h *Hub) BroadcastToRoles(restaurantID string, roles []string, messageType MessageType, payload interface{}) {
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		h.log.Error("failed to marshal roles payload", zap.Error(err))
		return
	}

	msg := Message{
		Type:      messageType,
		Payload:   payloadBytes,
		Timestamp: time.Now().UTC(),
	}

	msgBytes, err := json.Marshal(msg)
	if err != nil {
		h.log.Error("failed to marshal roles message", zap.Error(err))
		return
	}

	roleSet := make(map[string]bool, len(roles))
	for _, r := range roles {
		roleSet[strings.ToUpper(r)] = true
	}

	h.mu.RLock()
	defer h.mu.RUnlock()

	clients, ok := h.clients[restaurantID]
	if !ok {
		return
	}

	for client := range clients {
		if roleSet[strings.ToUpper(client.Role)] {
			select {
			case client.Send <- msgBytes:
			default:
				go func(c *Client) {
					h.unregister <- c
				}(client)
			}
		}
	}
}

func (h *Hub) registerClient(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	restaurantKey := "global"
	if client.RestaurantID != nil {
		restaurantKey = client.RestaurantID.String()
	}

	if h.clients[restaurantKey] == nil {
		h.clients[restaurantKey] = make(map[*Client]bool)
	}

	h.clients[restaurantKey][client] = true
	h.clientsByID[client.ID] = client

	h.log.Debug("client registered",
		zap.String("client_id", client.ID),
		zap.String("user_id", client.UserID.String()),
		zap.String("restaurant", restaurantKey),
	)
}

func (h *Hub) unregisterClient(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	restaurantKey := "global"
	if client.RestaurantID != nil {
		restaurantKey = client.RestaurantID.String()
	}

	if clients, ok := h.clients[restaurantKey]; ok {
		if _, exists := clients[client]; exists {
			delete(clients, client)
			close(client.Send)
			delete(h.clientsByID, client.ID)

			h.log.Debug("client unregistered",
				zap.String("client_id", client.ID),
				zap.String("user_id", client.UserID.String()),
			)
		}
	}
}

//nolint:gocognit // complex broadcast routing requires many checks
func (h *Hub) broadcastMessage(message *BroadcastMessage) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	// Broadcast to specific restaurant
	if message.RestaurantID != "*" {
		if clients, ok := h.clients[message.RestaurantID]; ok {
			for client := range clients {
				if message.ExcludeClient != nil && client == message.ExcludeClient {
					continue
				}
				select {
				case client.Send <- message.Message:
				default:
					go func(c *Client) {
						h.unregister <- c
					}(client)
				}
			}
		}
		return
	}

	// Broadcast to all
	for _, clients := range h.clients {
		for client := range clients {
			if message.ExcludeClient != nil && client == message.ExcludeClient {
				continue
			}
			select {
			case client.Send <- message.Message:
			default:
				go func(c *Client) {
					h.unregister <- c
				}(client)
			}
		}
	}
}

func (h *Hub) closeAllClients() {
	h.mu.Lock()
	defer h.mu.Unlock()

	for _, clients := range h.clients {
		for client := range clients {
			close(client.Send)
		}
	}

	h.clients = make(map[string]map[*Client]bool)
	h.clientsByID = make(map[string]*Client)
}

// GetClientCount returns the number of connected clients.
func (h *Hub) GetClientCount() int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	count := 0
	for _, clients := range h.clients {
		count += len(clients)
	}
	return count
}

// GetRestaurantClientCount returns the number of clients for a restaurant.
func (h *Hub) GetRestaurantClientCount(restaurantID string) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if clients, ok := h.clients[restaurantID]; ok {
		return len(clients)
	}
	return 0
}
