package postgres

import (
	"context"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// createTestTable is a helper to create a table for testing.
func createTestTable(t *testing.T, repo *TableRepository, restaurantID uuid.UUID, tableNumber int) *domain.Table {
	t.Helper()

	qrCode := "qr-test-" + uuid.New().String()[:8]
	table := &domain.Table{
		RestaurantID: restaurantID,
		TableNumber:  tableNumber,
		QRCode:       qrCode,
		Capacity:     4,
		Status:       domain.TableStatusAvailable,
		IsActive:     true,
	}

	err := repo.Create(table)
	require.NoError(t, err)

	t.Cleanup(func() {
		ctx := context.Background()
		_, _ = repo.db.ExecContext(ctx, "DELETE FROM table_sessions WHERE table_id = $1", table.ID)
		_, _ = repo.db.ExecContext(ctx, "DELETE FROM tables WHERE id = $1", table.ID)
	})

	return table
}

func TestTableRepository_Create(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("creates table successfully", func(t *testing.T) {
		table := &domain.Table{
			RestaurantID: restaurantID,
			TableNumber:  100,
			QRCode:       "qr-create-" + uuid.New().String()[:8],
			Capacity:     4,
			Status:       domain.TableStatusAvailable,
			IsActive:     true,
		}

		err := repo.Create(table)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, table.ID)
		assert.False(t, table.CreatedAt.IsZero())
		assert.False(t, table.UpdatedAt.IsZero())

		t.Cleanup(func() {
			_, _ = db.ExecContext(context.Background(), "DELETE FROM tables WHERE id = $1", table.ID)
		})
	})

	t.Run("creates table with optional fields", func(t *testing.T) {
		name := "Window Seat"
		section := "Patio"
		location := "Patio"
		qrURL := "https://example.com/qr/101"
		qrData := "https://app.example.com/menu/101"

		table := &domain.Table{
			RestaurantID: restaurantID,
			TableNumber:  101,
			Name:         &name,
			QRCode:       "qr-opts-" + uuid.New().String()[:8],
			QRCodeURL:    &qrURL,
			QRCodeData:   &qrData,
			Capacity:     2,
			Status:       domain.TableStatusAvailable,
			Section:      &section,
			Location:     &location,
			IsActive:     true,
		}

		err := repo.Create(table)
		require.NoError(t, err)

		// Verify by fetching
		fetched, err := repo.GetByID(table.ID)
		require.NoError(t, err)
		assert.Equal(t, &name, fetched.Name)
		assert.Equal(t, &section, fetched.Section)
		assert.Equal(t, &location, fetched.Location)
		assert.Equal(t, &qrURL, fetched.QRCodeURL)
		assert.Equal(t, &qrData, fetched.QRCodeData)

		t.Cleanup(func() {
			_, _ = db.ExecContext(context.Background(), "DELETE FROM tables WHERE id = $1", table.ID)
		})
	})

	t.Run("returns error for duplicate table number", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 200)

		dup := &domain.Table{
			RestaurantID: restaurantID,
			TableNumber:  tbl.TableNumber,
			QRCode:       "qr-dup-" + uuid.New().String()[:8],
			Capacity:     2,
			Status:       domain.TableStatusAvailable,
			IsActive:     true,
		}

		err := repo.Create(dup)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})

	t.Run("returns error for duplicate QR code", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 201)

		dup := &domain.Table{
			RestaurantID: restaurantID,
			TableNumber:  202,
			QRCode:       tbl.QRCode,
			Capacity:     2,
			Status:       domain.TableStatusAvailable,
			IsActive:     true,
		}

		err := repo.Create(dup)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})
}

func TestTableRepository_GetByID(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns table", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 300)

		fetched, err := repo.GetByID(tbl.ID)
		require.NoError(t, err)
		assert.Equal(t, tbl.ID, fetched.ID)
		assert.Equal(t, tbl.RestaurantID, fetched.RestaurantID)
		assert.Equal(t, tbl.TableNumber, fetched.TableNumber)
		assert.Equal(t, tbl.Capacity, fetched.Capacity)
		assert.Equal(t, domain.TableStatusAvailable, fetched.Status)
		assert.True(t, fetched.IsActive)
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		_, err := repo.GetByID(uuid.New())
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_GetByQRCode(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns table by QR code", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 400)

		fetched, err := repo.GetByQRCode(tbl.QRCode)
		require.NoError(t, err)
		assert.Equal(t, tbl.ID, fetched.ID)
	})

	t.Run("returns error for invalid QR code", func(t *testing.T) {
		_, err := repo.GetByQRCode("nonexistent-qr-code")
		require.Error(t, err)
		assert.Contains(t, err.Error(), "QR code")
	})
}

func TestTableRepository_GetByNumber(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns table by number", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 500)

		fetched, err := repo.GetByNumber(restaurantID, 500)
		require.NoError(t, err)
		assert.Equal(t, tbl.ID, fetched.ID)
	})

	t.Run("returns error for non-existent number", func(t *testing.T) {
		_, err := repo.GetByNumber(restaurantID, 9999)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})

	t.Run("tenant isolation - different restaurant", func(t *testing.T) {
		createTestTable(t, repo, restaurantID, 501)
		otherRestaurant := createTestRestaurant(t, db)

		_, err := repo.GetByNumber(otherRestaurant, 501)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_Update(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("updates table fields", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 600)

		name := "VIP Table"
		location := "Private Room"
		tbl.Name = &name
		tbl.Location = &location
		tbl.Capacity = 8
		tbl.Status = domain.TableStatusReserved

		err := repo.Update(tbl)
		require.NoError(t, err)

		fetched, err := repo.GetByID(tbl.ID)
		require.NoError(t, err)
		assert.Equal(t, &name, fetched.Name)
		assert.Equal(t, &location, fetched.Location)
		assert.Equal(t, 8, fetched.Capacity)
		assert.Equal(t, domain.TableStatusReserved, fetched.Status)
	})

	t.Run("returns error for non-existent table", func(t *testing.T) {
		tbl := &domain.Table{
			ID:           uuid.New(),
			RestaurantID: restaurantID,
			TableNumber:  999,
			QRCode:       "qr-nope",
			Capacity:     2,
			Status:       domain.TableStatusAvailable,
		}

		err := repo.Update(tbl)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_UpdateStatus(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("updates status", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 700)

		err := repo.UpdateStatus(tbl.ID, domain.TableStatusOccupied)
		require.NoError(t, err)

		fetched, err := repo.GetByID(tbl.ID)
		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusOccupied, fetched.Status)
	})

	t.Run("returns error for non-existent table", func(t *testing.T) {
		err := repo.UpdateStatus(uuid.New(), domain.TableStatusAvailable)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_Delete(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("soft-deletes table", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 800)

		err := repo.Delete(tbl.ID)
		require.NoError(t, err)

		// Should not be found
		_, err = repo.GetByID(tbl.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})

	t.Run("returns error for non-existent table", func(t *testing.T) {
		err := repo.Delete(uuid.New())
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})

	t.Run("double delete returns error", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 801)

		err := repo.Delete(tbl.ID)
		require.NoError(t, err)

		err = repo.Delete(tbl.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_List(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	tbl1 := createTestTable(t, repo, restaurantID, 900)
	tbl2 := createTestTable(t, repo, restaurantID, 901)
	_ = repo.UpdateStatus(tbl2.ID, domain.TableStatusOccupied)

	t.Run("lists all tables for restaurant", func(t *testing.T) {
		tables, err := repo.GetByRestaurant(restaurantID)
		require.NoError(t, err)
		assert.GreaterOrEqual(t, len(tables), 2)
	})

	t.Run("filters by status", func(t *testing.T) {
		status := domain.TableStatusAvailable
		tables, err := repo.List(domain.TableFilter{
			RestaurantID: &restaurantID,
			Status:       &status,
		})
		require.NoError(t, err)

		for _, tbl := range tables {
			assert.Equal(t, domain.TableStatusAvailable, tbl.Status)
		}
		// tbl1 should be in the results
		found := false
		for _, tbl := range tables {
			if tbl.ID == tbl1.ID {
				found = true
			}
		}
		assert.True(t, found)
	})

	t.Run("filters by min capacity", func(t *testing.T) {
		minCap := 10
		tables, err := repo.List(domain.TableFilter{
			RestaurantID: &restaurantID,
			MinCapacity:  &minCap,
		})
		require.NoError(t, err)
		for _, tbl := range tables {
			assert.GreaterOrEqual(t, tbl.Capacity, 10)
		}
	})

	t.Run("tenant isolation", func(t *testing.T) {
		otherRestaurant := createTestRestaurant(t, db)
		tables, err := repo.GetByRestaurant(otherRestaurant)
		require.NoError(t, err)
		assert.Empty(t, tables)
	})
}

func TestTableRepository_SetCurrentOrder(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("sets and clears current order", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1000)

		// We can't set a real order ID without creating an order,
		// but we can test the nil case (clearing)
		err := repo.SetCurrentOrder(tbl.ID, nil)
		require.NoError(t, err)

		fetched, err := repo.GetByID(tbl.ID)
		require.NoError(t, err)
		assert.Nil(t, fetched.CurrentOrderID)
	})

	t.Run("returns error for non-existent table", func(t *testing.T) {
		err := repo.SetCurrentOrder(uuid.New(), nil)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_QRCodeExists(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns true for existing QR code", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1100)

		exists, err := repo.QRCodeExists(tbl.QRCode, nil)
		require.NoError(t, err)
		assert.True(t, exists)
	})

	t.Run("returns false when excluding self", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1101)

		exists, err := repo.QRCodeExists(tbl.QRCode, &tbl.ID)
		require.NoError(t, err)
		assert.False(t, exists)
	})

	t.Run("returns false for non-existent QR code", func(t *testing.T) {
		exists, err := repo.QRCodeExists("nonexistent-qr-"+uuid.New().String(), nil)
		require.NoError(t, err)
		assert.False(t, exists)
	})
}

func TestTableRepository_TableNumberExists(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns true for existing number", func(t *testing.T) {
		createTestTable(t, repo, restaurantID, 1200)

		exists, err := repo.TableNumberExists(restaurantID, 1200, nil)
		require.NoError(t, err)
		assert.True(t, exists)
	})

	t.Run("returns false for different restaurant", func(t *testing.T) {
		createTestTable(t, repo, restaurantID, 1201)
		otherRestaurant := createTestRestaurant(t, db)

		exists, err := repo.TableNumberExists(otherRestaurant, 1201, nil)
		require.NoError(t, err)
		assert.False(t, exists)
	})
}

// --- Session tests ---

func TestTableRepository_CreateSession(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("creates session", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1300)
		customerName := "Alice"
		count := 3

		session := &domain.TableSession{
			TableID:       tbl.ID,
			RestaurantID:  &restaurantID,
			CustomerName:  &customerName,
			PartySize:     3,
			CustomerCount: &count,
			Status:        domain.SessionStatusActive,
		}

		err := repo.CreateSession(session)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, session.ID)
		assert.False(t, session.StartedAt.IsZero())
	})
}

func TestTableRepository_GetActiveSession(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns active session", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1400)
		name := "Bob"

		session := &domain.TableSession{
			TableID:      tbl.ID,
			RestaurantID: &restaurantID,
			CustomerName: &name,
			PartySize:    2,
			Status:       domain.SessionStatusActive,
		}
		err := repo.CreateSession(session)
		require.NoError(t, err)

		active, err := repo.GetActiveSession(tbl.ID)
		require.NoError(t, err)
		require.NotNil(t, active)
		assert.Equal(t, session.ID, active.ID)
		assert.Equal(t, domain.SessionStatusActive, active.Status)
	})

	t.Run("returns nil when no active session", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1401)

		active, err := repo.GetActiveSession(tbl.ID)
		require.NoError(t, err)
		assert.Nil(t, active)
	})
}

func TestTableRepository_EndSession(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("ends session", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1500)

		session := &domain.TableSession{
			TableID:      tbl.ID,
			RestaurantID: &restaurantID,
			PartySize:    2,
			Status:       domain.SessionStatusActive,
		}
		err := repo.CreateSession(session)
		require.NoError(t, err)

		err = repo.EndSession(session.ID)
		require.NoError(t, err)

		// Should no longer be active
		active, err := repo.GetActiveSession(tbl.ID)
		require.NoError(t, err)
		assert.Nil(t, active)

		// Verify ended session
		ended, err := repo.GetSessionByID(session.ID)
		require.NoError(t, err)
		assert.NotNil(t, ended.EndedAt)
		assert.Equal(t, domain.SessionStatusCompleted, ended.Status)
	})

	t.Run("returns error for already ended session", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1501)

		session := &domain.TableSession{
			TableID:      tbl.ID,
			RestaurantID: &restaurantID,
			PartySize:    2,
			Status:       domain.SessionStatusActive,
		}
		err := repo.CreateSession(session)
		require.NoError(t, err)

		err = repo.EndSession(session.ID)
		require.NoError(t, err)

		// Second end should fail
		err = repo.EndSession(session.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

func TestTableRepository_UpdateSession(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("updates session with analytics data", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1600)

		session := &domain.TableSession{
			TableID:      tbl.ID,
			RestaurantID: &restaurantID,
			PartySize:    4,
			Status:       domain.SessionStatusActive,
		}
		err := repo.CreateSession(session)
		require.NoError(t, err)

		// Simulate ending via domain method
		session.End(7500)
		err = repo.UpdateSession(session)
		require.NoError(t, err)

		fetched, err := repo.GetSessionByID(session.ID)
		require.NoError(t, err)
		assert.NotNil(t, fetched.EndedAt)
		assert.NotNil(t, fetched.DurationMinutes)
		assert.NotNil(t, fetched.TotalAmount)
		assert.Equal(t, int64(7500), *fetched.TotalAmount)
		assert.Equal(t, domain.SessionStatusCompleted, fetched.Status)
	})
}

func TestTableRepository_ListSessions(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)
	tbl := createTestTable(t, repo, restaurantID, 1700)

	// Create a few sessions
	for i := 0; i < 3; i++ {
		session := &domain.TableSession{
			TableID:      tbl.ID,
			RestaurantID: &restaurantID,
			PartySize:    i + 1,
			Status:       domain.SessionStatusActive,
		}
		err := repo.CreateSession(session)
		require.NoError(t, err)

		// End all but the last
		if i < 2 {
			session.End(int64((i + 1) * 1000))
			_ = repo.UpdateSession(session)
		}
	}

	t.Run("lists by restaurant", func(t *testing.T) {
		sessions, total, err := repo.ListSessions(domain.SessionFilter{
			RestaurantID: &restaurantID,
		})
		require.NoError(t, err)
		assert.GreaterOrEqual(t, total, 3)
		assert.GreaterOrEqual(t, len(sessions), 3)
	})

	t.Run("lists by table", func(t *testing.T) {
		sessions, total, err := repo.ListSessions(domain.SessionFilter{
			TableID: &tbl.ID,
		})
		require.NoError(t, err)
		assert.GreaterOrEqual(t, total, 3)
		for _, s := range sessions {
			assert.Equal(t, tbl.ID, s.TableID)
		}
	})

	t.Run("filters by status", func(t *testing.T) {
		status := domain.SessionStatusActive
		sessions, _, err := repo.ListSessions(domain.SessionFilter{
			TableID: &tbl.ID,
			Status:  &status,
		})
		require.NoError(t, err)
		for _, s := range sessions {
			assert.Equal(t, domain.SessionStatusActive, s.Status)
		}
	})

	t.Run("respects limit and offset", func(t *testing.T) {
		sessions, total, err := repo.ListSessions(domain.SessionFilter{
			TableID: &tbl.ID,
			Limit:   1,
			Offset:  0,
		})
		require.NoError(t, err)
		assert.Equal(t, 1, len(sessions))
		assert.GreaterOrEqual(t, total, 3)
	})

	t.Run("tenant isolation", func(t *testing.T) {
		otherRestaurant := createTestRestaurant(t, db)
		sessions, total, err := repo.ListSessions(domain.SessionFilter{
			RestaurantID: &otherRestaurant,
		})
		require.NoError(t, err)
		assert.Equal(t, 0, total)
		assert.Empty(t, sessions)
	})
}

func TestTableRepository_GetAverageSessionDuration(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("returns 0 with no sessions", func(t *testing.T) {
		avg, err := repo.GetAverageSessionDuration(restaurantID)
		require.NoError(t, err)
		assert.Equal(t, float64(0), avg)
	})

	t.Run("calculates average", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1800)

		// Create sessions with known durations
		for _, dur := range []int{30, 60, 90} {
			now := time.Now()
			ended := now.Add(time.Duration(dur) * time.Minute)
			session := &domain.TableSession{
				TableID:      tbl.ID,
				RestaurantID: &restaurantID,
				PartySize:    2,
				Status:       domain.SessionStatusActive,
			}
			err := repo.CreateSession(session)
			require.NoError(t, err)

			// Manually set duration since the DB trigger calculates on update
			_, err = db.ExecContext(context.Background(),
				`UPDATE table_sessions SET ended_at = $2, duration_minutes = $3, status = 'completed' WHERE id = $1`,
				session.ID, ended, dur,
			)
			require.NoError(t, err)
		}

		avg, err := repo.GetAverageSessionDuration(restaurantID)
		require.NoError(t, err)
		assert.InDelta(t, 60.0, avg, 0.1)
	})
}

func TestTableRepository_GetTableSessionCount(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewTableRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("counts sessions for table", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1900)

		for i := 0; i < 3; i++ {
			session := &domain.TableSession{
				TableID:      tbl.ID,
				RestaurantID: &restaurantID,
				PartySize:    2,
				Status:       domain.SessionStatusActive,
			}
			err := repo.CreateSession(session)
			require.NoError(t, err)
			_ = repo.EndSession(session.ID)
		}

		count, err := repo.GetTableSessionCount(tbl.ID)
		require.NoError(t, err)
		assert.Equal(t, 3, count)
	})

	t.Run("returns 0 for table with no sessions", func(t *testing.T) {
		tbl := createTestTable(t, repo, restaurantID, 1901)

		count, err := repo.GetTableSessionCount(tbl.ID)
		require.NoError(t, err)
		assert.Equal(t, 0, count)
	})
}
