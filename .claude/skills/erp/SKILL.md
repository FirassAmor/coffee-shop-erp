---
name: erp-patterns
description: >
  Use this skill for ALL ERP business logic tasks: order lifecycle,
  inventory management, table management, kitchen workflow, stock
  deductions, and session tracking. Enforces restaurant ERP domain rules.
---

# Restaurant ERP Business Logic Skill

## System Overview
Customer scans QR → Places Order → Stock Deducted → Table Occupied
↓
Kitchen receives order → Chef prepares → Marks Ready → Staff delivers
↓
Table → Cleaning → Available
↓
Session ends → Analytics recorded

## Core Domain Rules (NEVER VIOLATE)

### Orders
- Order total = SUM(items × price) + SUM(modifiers × price)
- Stock MUST be checked BEFORE order is created
- Stock deduction + order creation = SINGLE transaction
- Cancellation MUST restore stock in same transaction
- Order source must be tracked: QR_SCAN | COUNTER | PHONE | DELIVERY

### Tables
- Table status transitions (only these are valid):
AVAILABLE → OCCUPIED (when order placed via QR)
AVAILABLE → RESERVED (manual)
AVAILABLE → OUT_OF_SERVICE (manual)
OCCUPIED → CLEANING (when order completed)
OCCUPIED → AVAILABLE (emergency/override)
RESERVED → OCCUPIED (customer arrives)
RESERVED → AVAILABLE (cancelled reservation)
CLEANING → AVAILABLE (staff marks clean)
OUT_OF_SERVICE → AVAILABLE (repaired)
- Table session MUST be created when table becomes OCCUPIED
- Table session MUST end when table moves to CLEANING
- Session records: start_time, end_time, duration, total_amount

### Inventory (Stock)
- Stock stored in PORTIONS (smallest unit), not grams/ml
- 1 portion = smallest amount used in any recipe
- Stock movements: always log reason + reference
- Movement types: PURCHASE | AUTO_DEDUCT | MANUAL_ADJUST | RESTORE
- Auto-deduct on order creation, restore on cancellation
- Menu item availability = can_make > 0 (recalculate after each order)

### Kitchen
- Kitchen sees: PENDING + CONFIRMED as "NEW"
- Kitchen transitions:
NEW (PENDING/CONFIRMED) → PREPARING (chef starts)
PREPARING → READY (chef done)
READY → DELIVERED (staff takes to table)
- Urgent threshold: order waiting > 10 minutes = urgent flag
- Orders sorted oldest-first in kitchen (FIFO)

## Cross-Feature Integration Rules

### Order → Table (CRITICAL)
On Order CREATE with tableId:

Validate table.status == AVAILABLE (reject if OCCUPIED)
Create order record
Deduct stock
Set table.status = OCCUPIED
Set table.current_order_id = order.id
Create table_session record
→ ALL in single transaction

On Order COMPLETE:

Set order.status = COMPLETED
Set table.status = CLEANING
Clear table.current_order_id
End table_session (set ended_at, duration, total_amount)
→ ALL in single transaction

On Order CANCEL:

Set order.status = CANCELLED
Restore stock movements
Set table.status = AVAILABLE (if was OCCUPIED)
Clear table.current_order_id
End table_session with amount=0
→ ALL in single transaction


### Order → Kitchen
New order created → appears in kitchen as "NEW"
Kitchen marks PREPARING → order.status = PREPARING
Kitchen marks READY → order.status = READY
Kitchen marks DELIVERED → order.status = DELIVERED
Staff marks table CLEANING → session ends

### Order → Inventory
On order create:
For each item in order:
For each ingredient in recipe:
deduct ingredient.stock by (portions_required × quantity)
log StockMovement (AUTO_DEDUCT, reason=ORDER)
After deduction:
Recalculate can_make for ALL menu items
Update menu_item.is_available = can_make > 0

## API Design Rules

### URL Structure
/api/v1/[resource]           GET (list), POST (create)
/api/v1/[resource]/:id       GET (detail), PUT (update), DELETE
/api/v1/[resource]/:id/[action]  POST (state change)
Examples:
POST /api/v1/orders                     → create order
POST /api/v1/tables/:id/status          → update status
POST /api/v1/kitchen/orders/:id/ready   → mark ready
GET  /api/v1/kitchen/orders             → kitchen display
GET  /public/tables/qr/:tableId         → public (no auth)

### Auth Roles
OWNER   → full access
MANAGER → manage + view (no billing/sensitive)
STAFF   → operational actions (status updates, kitchen)
PUBLIC  → QR scan endpoints only (no auth)

### Response envelope (always)
```json
// Success
{ "data": { ... }, "message": "Optional" }

// List
{ "data": { "items": [...], "total": 10 } }

// Error
{ "error": { "code": "SCREAMING_SNAKE", "message": "Human readable" } }
```

## Analytics Rules

### What to Always Track
- Table sessions: start, end, duration, amount, customer_count
- Order timing: placed_at, started_at (kitchen), completed_at
- Stock movements: every change with reason + reference
- Kitchen timing: elapsed from order to ready

### Key Metrics to Support
Occupancy Rate = (occupied_tables / total_tables) × 100
Table Turnover = sessions_today / active_tables
Avg Session    = AVG(duration_minutes) from table_sessions
Avg Prep Time  = AVG(ready_at - placed_at) from orders
Revenue/Table  = SUM(amount) / active_tables

## Data Consistency Checklist

Before implementing any feature involving multiple records, verify:

- [ ] Is this wrapped in a transaction?
- [ ] Does it restore state on failure?
- [ ] Is restaurant_id always included in WHERE?
- [ ] Are all status transitions validated before executing?
- [ ] Is stock checked before deducting?
- [ ] Is a session created/ended when needed?
- [ ] Is a stock movement logged?
- [ ] Is menu availability recalculated after stock changes?
