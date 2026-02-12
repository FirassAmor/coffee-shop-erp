package domain

import (
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestTableStatus_IsValid(t *testing.T) {
	tests := []struct {
		name   string
		status TableStatus
		want   bool
	}{
		{"available", TableStatusAvailable, true},
		{"occupied", TableStatusOccupied, true},
		{"reserved", TableStatusReserved, true},
		{"cleaning", TableStatusCleaning, true},
		{"out_of_service", TableStatusOutOfService, true},
		{"invalid", TableStatus("invalid"), false},
		{"empty", TableStatus(""), false},
		{"uppercase", TableStatus("AVAILABLE"), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.status.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestTable_Validate(t *testing.T) {
	validID := uuid.New()

	tests := []struct {
		name        string
		table       Table
		wantErr     bool
		errContains string
	}{
		{
			name: "valid table",
			table: Table{
				RestaurantID: validID,
				TableNumber:  1,
				QRCode:       "qr-123",
				Capacity:     4,
				Status:       TableStatusAvailable,
				IsActive:     true,
			},
			wantErr: false,
		},
		{
			name: "missing restaurant_id",
			table: Table{
				TableNumber: 1,
				QRCode:      "qr-123",
				Capacity:    4,
				Status:      TableStatusAvailable,
			},
			wantErr:     true,
			errContains: "restaurant_id",
		},
		{
			name: "zero table number",
			table: Table{
				RestaurantID: validID,
				TableNumber:  0,
				QRCode:       "qr-123",
				Capacity:     4,
				Status:       TableStatusAvailable,
			},
			wantErr:     true,
			errContains: "table number",
		},
		{
			name: "negative table number",
			table: Table{
				RestaurantID: validID,
				TableNumber:  -1,
				QRCode:       "qr-123",
				Capacity:     4,
				Status:       TableStatusAvailable,
			},
			wantErr:     true,
			errContains: "table number",
		},
		{
			name: "zero capacity",
			table: Table{
				RestaurantID: validID,
				TableNumber:  1,
				QRCode:       "qr-123",
				Capacity:     0,
				Status:       TableStatusAvailable,
			},
			wantErr:     true,
			errContains: "capacity",
		},
		{
			name: "negative capacity",
			table: Table{
				RestaurantID: validID,
				TableNumber:  1,
				QRCode:       "qr-123",
				Capacity:     -1,
				Status:       TableStatusAvailable,
			},
			wantErr:     true,
			errContains: "capacity",
		},
		{
			name: "missing qr_code",
			table: Table{
				RestaurantID: validID,
				TableNumber:  1,
				QRCode:       "",
				Capacity:     4,
				Status:       TableStatusAvailable,
			},
			wantErr:     true,
			errContains: "qr_code",
		},
		{
			name: "invalid status",
			table: Table{
				RestaurantID: validID,
				TableNumber:  1,
				QRCode:       "qr-123",
				Capacity:     4,
				Status:       TableStatus("bogus"),
			},
			wantErr:     true,
			errContains: "status",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.table.Validate()
			if (err != nil) != tt.wantErr {
				t.Errorf("Validate() error = %v, wantErr %v", err, tt.wantErr)
			}
			if tt.wantErr && err != nil && tt.errContains != "" {
				if !containsString(err.Error(), tt.errContains) {
					t.Errorf("Validate() error = %v, should contain %q", err, tt.errContains)
				}
			}
		})
	}
}

func TestTable_CanTransitionTo(t *testing.T) {
	tests := []struct {
		name      string
		from      TableStatus
		to        TableStatus
		canChange bool
	}{
		// From available
		{"available -> occupied", TableStatusAvailable, TableStatusOccupied, true},
		{"available -> reserved", TableStatusAvailable, TableStatusReserved, true},
		{"available -> out_of_service", TableStatusAvailable, TableStatusOutOfService, true},
		{"available -> cleaning", TableStatusAvailable, TableStatusCleaning, false},
		{"available -> available", TableStatusAvailable, TableStatusAvailable, false},

		// From occupied
		{"occupied -> cleaning", TableStatusOccupied, TableStatusCleaning, true},
		{"occupied -> available", TableStatusOccupied, TableStatusAvailable, true},
		{"occupied -> out_of_service", TableStatusOccupied, TableStatusOutOfService, true},
		{"occupied -> reserved", TableStatusOccupied, TableStatusReserved, false},
		{"occupied -> occupied", TableStatusOccupied, TableStatusOccupied, false},

		// From reserved
		{"reserved -> occupied", TableStatusReserved, TableStatusOccupied, true},
		{"reserved -> available", TableStatusReserved, TableStatusAvailable, true},
		{"reserved -> out_of_service", TableStatusReserved, TableStatusOutOfService, true},
		{"reserved -> cleaning", TableStatusReserved, TableStatusCleaning, false},

		// From cleaning
		{"cleaning -> available", TableStatusCleaning, TableStatusAvailable, true},
		{"cleaning -> out_of_service", TableStatusCleaning, TableStatusOutOfService, true},
		{"cleaning -> occupied", TableStatusCleaning, TableStatusOccupied, false},
		{"cleaning -> reserved", TableStatusCleaning, TableStatusReserved, false},

		// From out_of_service
		{"out_of_service -> available", TableStatusOutOfService, TableStatusAvailable, true},
		{"out_of_service -> occupied", TableStatusOutOfService, TableStatusOccupied, false},
		{"out_of_service -> reserved", TableStatusOutOfService, TableStatusReserved, false},
		{"out_of_service -> cleaning", TableStatusOutOfService, TableStatusCleaning, false},

		// Invalid current status
		{"invalid -> available", TableStatus("invalid"), TableStatusAvailable, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			table := &Table{Status: tt.from}
			if got := table.CanTransitionTo(tt.to); got != tt.canChange {
				t.Errorf("CanTransitionTo(%s) from %s = %v, want %v", tt.to, tt.from, got, tt.canChange)
			}
		})
	}
}

func TestTable_SetOccupied(t *testing.T) {
	orderID := uuid.New()

	tests := []struct {
		name       string
		fromStatus TableStatus
		wantErr    bool
	}{
		{"from available", TableStatusAvailable, false},
		{"from reserved", TableStatusReserved, false},
		{"from occupied", TableStatusOccupied, true},
		{"from cleaning", TableStatusCleaning, true},
		{"from out_of_service", TableStatusOutOfService, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			table := &Table{Status: tt.fromStatus}
			err := table.SetOccupied(&orderID, "John")
			if (err != nil) != tt.wantErr {
				t.Errorf("SetOccupied() error = %v, wantErr %v", err, tt.wantErr)
			}
			if !tt.wantErr {
				if table.Status != TableStatusOccupied {
					t.Errorf("Status = %v, want %v", table.Status, TableStatusOccupied)
				}
				if table.CurrentOrderID == nil || *table.CurrentOrderID != orderID {
					t.Error("CurrentOrderID not set correctly")
				}
				if table.OccupiedAt == nil {
					t.Error("OccupiedAt not set")
				}
				if table.OccupiedBy == nil || *table.OccupiedBy != "John" {
					t.Error("OccupiedBy not set correctly")
				}
			}
		})
	}
}

func TestTable_SetOccupied_EmptyName(t *testing.T) {
	table := &Table{Status: TableStatusAvailable}
	err := table.SetOccupied(nil, "")
	if err != nil {
		t.Fatalf("SetOccupied() unexpected error: %v", err)
	}
	if table.OccupiedBy != nil {
		t.Errorf("OccupiedBy = %v, want nil for empty name", table.OccupiedBy)
	}
}

func TestTable_SetCleaning(t *testing.T) {
	tests := []struct {
		name       string
		fromStatus TableStatus
		wantErr    bool
	}{
		{"from occupied", TableStatusOccupied, false},
		{"from available", TableStatusAvailable, true},
		{"from reserved", TableStatusReserved, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			orderID := uuid.New()
			table := &Table{Status: tt.fromStatus, CurrentOrderID: &orderID}
			err := table.SetCleaning()
			if (err != nil) != tt.wantErr {
				t.Errorf("SetCleaning() error = %v, wantErr %v", err, tt.wantErr)
			}
			if !tt.wantErr {
				if table.Status != TableStatusCleaning {
					t.Errorf("Status = %v, want %v", table.Status, TableStatusCleaning)
				}
				if table.CurrentOrderID != nil {
					t.Error("CurrentOrderID should be nil after cleaning")
				}
			}
		})
	}
}

func TestTable_SetAvailable(t *testing.T) {
	tests := []struct {
		name       string
		fromStatus TableStatus
		wantErr    bool
	}{
		{"from cleaning", TableStatusCleaning, false},
		{"from occupied", TableStatusOccupied, false},
		{"from reserved", TableStatusReserved, false},
		{"from out_of_service", TableStatusOutOfService, false},
		{"from available", TableStatusAvailable, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			now := time.Now()
			name := "John"
			table := &Table{
				Status:     tt.fromStatus,
				OccupiedAt: &now,
				OccupiedBy: &name,
			}
			err := table.SetAvailable()
			if (err != nil) != tt.wantErr {
				t.Errorf("SetAvailable() error = %v, wantErr %v", err, tt.wantErr)
			}
			if !tt.wantErr {
				if table.Status != TableStatusAvailable {
					t.Errorf("Status = %v, want %v", table.Status, TableStatusAvailable)
				}
				if table.OccupiedAt != nil {
					t.Error("OccupiedAt should be nil")
				}
				if table.OccupiedBy != nil {
					t.Error("OccupiedBy should be nil")
				}
				if table.CurrentOrderID != nil {
					t.Error("CurrentOrderID should be nil")
				}
			}
		})
	}
}

func TestTable_SetReserved(t *testing.T) {
	table := &Table{Status: TableStatusAvailable}
	if err := table.SetReserved(); err != nil {
		t.Fatalf("SetReserved() unexpected error: %v", err)
	}
	if table.Status != TableStatusReserved {
		t.Errorf("Status = %v, want %v", table.Status, TableStatusReserved)
	}

	// Cannot reserve from cleaning
	table2 := &Table{Status: TableStatusCleaning}
	if err := table2.SetReserved(); err == nil {
		t.Error("SetReserved() from cleaning should fail")
	}
}

func TestTable_SetOutOfService(t *testing.T) {
	table := &Table{Status: TableStatusAvailable}
	if err := table.SetOutOfService(); err != nil {
		t.Fatalf("SetOutOfService() unexpected error: %v", err)
	}
	if table.Status != TableStatusOutOfService {
		t.Errorf("Status = %v, want %v", table.Status, TableStatusOutOfService)
	}
	if table.OccupiedAt != nil || table.OccupiedBy != nil || table.CurrentOrderID != nil {
		t.Error("occupancy fields should be cleared")
	}
}

func TestTable_GetOccupancyDuration(t *testing.T) {
	t.Run("not occupied", func(t *testing.T) {
		table := &Table{}
		if got := table.GetOccupancyDuration(); got != 0 {
			t.Errorf("GetOccupancyDuration() = %v, want 0", got)
		}
	})

	t.Run("occupied", func(t *testing.T) {
		past := time.Now().Add(-30 * time.Minute)
		table := &Table{OccupiedAt: &past}
		duration := table.GetOccupancyDuration()
		if duration < 29*time.Minute || duration > 31*time.Minute {
			t.Errorf("GetOccupancyDuration() = %v, want ~30m", duration)
		}
	})
}

func TestTable_IsAvailable(t *testing.T) {
	tests := []struct {
		status TableStatus
		want   bool
	}{
		{TableStatusAvailable, true},
		{TableStatusOccupied, false},
		{TableStatusReserved, false},
		{TableStatusCleaning, false},
		{TableStatusOutOfService, false},
	}
	for _, tt := range tests {
		table := &Table{Status: tt.status}
		if got := table.IsAvailable(); got != tt.want {
			t.Errorf("IsAvailable() with status %s = %v, want %v", tt.status, got, tt.want)
		}
	}
}

func TestTable_IsOccupied(t *testing.T) {
	tests := []struct {
		status TableStatus
		want   bool
	}{
		{TableStatusOccupied, true},
		{TableStatusAvailable, false},
	}
	for _, tt := range tests {
		table := &Table{Status: tt.status}
		if got := table.IsOccupied(); got != tt.want {
			t.Errorf("IsOccupied() with status %s = %v, want %v", tt.status, got, tt.want)
		}
	}
}

// --- TableSession Tests ---

func TestTableSession_Validate(t *testing.T) {
	validTableID := uuid.New()

	tests := []struct {
		name        string
		session     TableSession
		wantErr     bool
		errContains string
	}{
		{
			name: "valid session",
			session: TableSession{
				TableID:   validTableID,
				PartySize: 2,
				StartedAt: time.Now(),
				Status:    SessionStatusActive,
			},
			wantErr: false,
		},
		{
			name: "missing table_id",
			session: TableSession{
				PartySize: 2,
				StartedAt: time.Now(),
				Status:    SessionStatusActive,
			},
			wantErr:     true,
			errContains: "table_id",
		},
		{
			name: "zero party size",
			session: TableSession{
				TableID:   validTableID,
				PartySize: 0,
				StartedAt: time.Now(),
				Status:    SessionStatusActive,
			},
			wantErr:     true,
			errContains: "party_size",
		},
		{
			name: "end before start",
			session: TableSession{
				TableID:   validTableID,
				PartySize: 2,
				StartedAt: time.Now(),
				EndedAt:   timePtr(time.Now().Add(-1 * time.Hour)),
				Status:    SessionStatusActive,
			},
			wantErr:     true,
			errContains: "ended_at",
		},
		{
			name: "valid with end time",
			session: TableSession{
				TableID:   validTableID,
				PartySize: 2,
				StartedAt: time.Now().Add(-1 * time.Hour),
				EndedAt:   timePtr(time.Now()),
				Status:    SessionStatusCompleted,
			},
			wantErr: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.session.Validate()
			if (err != nil) != tt.wantErr {
				t.Errorf("Validate() error = %v, wantErr %v", err, tt.wantErr)
			}
			if tt.wantErr && err != nil && tt.errContains != "" {
				if !containsString(err.Error(), tt.errContains) {
					t.Errorf("Validate() error = %v, should contain %q", err, tt.errContains)
				}
			}
		})
	}
}

func TestTableSession_IsActive(t *testing.T) {
	tests := []struct {
		name    string
		session TableSession
		want    bool
	}{
		{
			name:    "active session",
			session: TableSession{Status: SessionStatusActive, EndedAt: nil},
			want:    true,
		},
		{
			name:    "completed session",
			session: TableSession{Status: SessionStatusCompleted, EndedAt: timePtr(time.Now())},
			want:    false,
		},
		{
			name:    "cancelled session",
			session: TableSession{Status: SessionStatusCancelled, EndedAt: timePtr(time.Now())},
			want:    false,
		},
		{
			name:    "active status but has end time",
			session: TableSession{Status: SessionStatusActive, EndedAt: timePtr(time.Now())},
			want:    false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.session.IsActive(); got != tt.want {
				t.Errorf("IsActive() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestTableSession_End(t *testing.T) {
	session := &TableSession{
		TableID:   uuid.New(),
		PartySize: 4,
		StartedAt: time.Now().Add(-45 * time.Minute),
		Status:    SessionStatusActive,
	}

	session.End(5000)

	if session.EndedAt == nil {
		t.Fatal("EndedAt should be set")
	}
	if session.Status != SessionStatusCompleted {
		t.Errorf("Status = %v, want %v", session.Status, SessionStatusCompleted)
	}
	if session.DurationMinutes == nil {
		t.Fatal("DurationMinutes should be set")
	}
	if *session.DurationMinutes < 44 || *session.DurationMinutes > 46 {
		t.Errorf("DurationMinutes = %v, want ~45", *session.DurationMinutes)
	}
	if session.TotalAmount == nil || *session.TotalAmount != 5000 {
		t.Errorf("TotalAmount = %v, want 5000", session.TotalAmount)
	}
}

func TestTableSession_Cancel(t *testing.T) {
	session := &TableSession{
		TableID:   uuid.New(),
		PartySize: 2,
		StartedAt: time.Now().Add(-10 * time.Minute),
		Status:    SessionStatusActive,
	}

	session.Cancel()

	if session.EndedAt == nil {
		t.Fatal("EndedAt should be set")
	}
	if session.Status != SessionStatusCancelled {
		t.Errorf("Status = %v, want %v", session.Status, SessionStatusCancelled)
	}
	if session.DurationMinutes == nil {
		t.Fatal("DurationMinutes should be set")
	}
	if session.TotalAmount != nil {
		t.Error("TotalAmount should be nil for cancelled session")
	}
}

func timePtr(t time.Time) *time.Time {
	return &t
}
