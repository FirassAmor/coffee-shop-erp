-- Waiter requests table for tracking customer assistance requests
CREATE TABLE IF NOT EXISTS waiter_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_id UUID NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    session_id UUID REFERENCES table_sessions(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'assistance',
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    notes TEXT,
    requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX idx_waiter_requests_restaurant_id ON waiter_requests(restaurant_id);
CREATE INDEX idx_waiter_requests_table_id ON waiter_requests(table_id);
CREATE INDEX idx_waiter_requests_status ON waiter_requests(status);
CREATE INDEX idx_waiter_requests_restaurant_status ON waiter_requests(restaurant_id, status);
CREATE INDEX idx_waiter_requests_requested_at ON waiter_requests(requested_at DESC);
