-- Claims/Feedback system

-- Claims table
CREATE TABLE claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id),
    order_id UUID REFERENCES orders(id),

    -- Claim details
    claim_type VARCHAR(50) NOT NULL,
    category VARCHAR(50) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    -- Customer info
    customer_name VARCHAR(255),
    customer_email VARCHAR(255),
    customer_phone VARCHAR(50),

    -- Claim content
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    images JSONB,

    -- Resolution
    assigned_to_id UUID REFERENCES users(id),
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT,

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,

    CONSTRAINT valid_claim_type CHECK (
        claim_type IN ('PRODUCT_QUALITY', 'SERVICE', 'GENERAL_FEEDBACK')
    ),
    CONSTRAINT valid_category CHECK (
        category IN (
            'FOOD_QUALITY', 'WRONG_ITEM', 'MISSING_ITEM',
            'SLOW_SERVICE', 'RUDE_STAFF', 'CLEANLINESS',
            'COMPLIMENT', 'SUGGESTION', 'OTHER'
        )
    ),
    CONSTRAINT valid_priority CHECK (
        priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')
    ),
    CONSTRAINT valid_status CHECK (
        status IN ('PENDING', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED')
    )
);

-- Claim responses/comments
CREATE TABLE claim_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),

    message TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT false,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_claims_restaurant
    ON claims(restaurant_id, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_claims_status
    ON claims(restaurant_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_claims_priority
    ON claims(restaurant_id, priority)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_claims_order
    ON claims(order_id)
    WHERE order_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX idx_claim_responses_claim
    ON claim_responses(claim_id, created_at ASC);

-- Triggers for updated_at
CREATE TRIGGER update_claims_updated_at
    BEFORE UPDATE ON claims
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_claim_responses_updated_at
    BEFORE UPDATE ON claim_responses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
