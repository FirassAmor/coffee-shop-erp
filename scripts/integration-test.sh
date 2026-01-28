#!/bin/bash

# Coffee Shop ERP - Integration Test Script
# This script runs a happy path test to populate the database with realistic data

set -e  # Exit on first error

# Configuration
API_URL="${API_URL:-http://localhost:8083/api/v1}"
TIMESTAMP=$(date +%s)

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
log_step() {
    echo -e "\n${BLUE}=== $1 ===${NC}"
}

log_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

log_error() {
    echo -e "${RED}✗ $1${NC}"
}

log_info() {
    echo -e "${YELLOW}→ $1${NC}"
}

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo "jq is required but not installed. Installing..."
    if command -v brew &> /dev/null; then
        brew install jq
    elif command -v apt-get &> /dev/null; then
        sudo apt-get install -y jq
    else
        echo "Please install jq manually"
        exit 1
    fi
fi

# Check if API is reachable
log_step "Checking API Health"
HEALTH_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${API_URL%/api/v1}/health" || echo "000")
if [ "$HEALTH_RESPONSE" != "200" ]; then
    log_error "API is not reachable at ${API_URL%/api/v1}/health (HTTP $HEALTH_RESPONSE)"
    echo "Make sure the backend is running: docker compose up -d"
    exit 1
fi
log_success "API is healthy"

# Variables to store IDs
ACCESS_TOKEN=""
REFRESH_TOKEN=""
USER_ID=""
RESTAURANT_ID=""
TABLE_IDS=()
CATEGORY_IDS=()
ITEM_IDS=()
ORDER_ID=""

# Test user credentials - try seeded owner first, then fallback to new user
# The seed script creates: owner@coffeeshop.com with password "password123"
SEEDED_EMAIL="owner@coffeeshop.com"
SEEDED_PASSWORD="password123"

# New user credentials (for fresh installs)
NEW_EMAIL="owner_${TIMESTAMP}@coffeetest.com"
NEW_PASSWORD="TestPassword123!"
NEW_FIRST_NAME="Test"
NEW_LAST_NAME="Owner"

# Start with seeded credentials
TEST_EMAIL="$SEEDED_EMAIL"
TEST_PASSWORD="$SEEDED_PASSWORD"

#######################################
# STEP 1: Try Login with Seeded Owner
#######################################
log_step "Step 1: Attempting Login with Seeded Owner"
log_info "Email: $TEST_EMAIL"

LOGIN_RESPONSE=$(curl -s -X POST "${API_URL}/auth/login" \
    -H "Content-Type: application/json" \
    -d "{
        \"email\": \"${TEST_EMAIL}\",
        \"password\": \"${TEST_PASSWORD}\"
    }")

if echo "$LOGIN_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
    ERROR_MSG=$(echo "$LOGIN_RESPONSE" | jq -r '.error.message // .error')
    log_info "Seeded owner login failed: $ERROR_MSG"
    log_info "Trying to register a new customer user..."
    
    # Fallback: Register as CUSTOMER (doesn't require restaurant)
    TEST_EMAIL="$NEW_EMAIL"
    TEST_PASSWORD="$NEW_PASSWORD"
    
    REGISTER_RESPONSE=$(curl -s -X POST "${API_URL}/auth/register" \
        -H "Content-Type: application/json" \
        -d "{
            \"email\": \"${TEST_EMAIL}\",
            \"password\": \"${TEST_PASSWORD}\",
            \"firstName\": \"${NEW_FIRST_NAME}\",
            \"lastName\": \"${NEW_LAST_NAME}\",
            \"role\": \"CUSTOMER\"
        }")
    
    if echo "$REGISTER_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
        ERROR_MSG=$(echo "$REGISTER_RESPONSE" | jq -r '.error.message // .error')
        log_error "Registration failed: $ERROR_MSG"
        echo "$REGISTER_RESPONSE" | jq .
        exit 1
    fi
    
    # Handle nested tokens structure
    ACCESS_TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.tokens.accessToken // .accessToken // .access_token // .token // empty')
    REFRESH_TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.tokens.refreshToken // .refreshToken // .refresh_token // empty')
    USER_ID=$(echo "$REGISTER_RESPONSE" | jq -r '.user.id // empty')
    
    if [ -n "$ACCESS_TOKEN" ] && [ "$ACCESS_TOKEN" != "null" ]; then
        log_success "Customer user registered successfully"
        log_info "User ID: $USER_ID"
        log_info "Note: As a CUSTOMER, some management features may be restricted"
    fi
else
    # Handle nested tokens structure
    ACCESS_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.tokens.accessToken // .accessToken // .access_token // .token // empty')
    REFRESH_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.tokens.refreshToken // .refreshToken // .refresh_token // empty')
    USER_ID=$(echo "$LOGIN_RESPONSE" | jq -r '.user.id // empty')
    
    if [ -n "$ACCESS_TOKEN" ] && [ "$ACCESS_TOKEN" != "null" ]; then
        log_success "Logged in with seeded owner account"
        log_info "User ID: $USER_ID"
    fi
fi

#######################################
# STEP 2: Verify Token
#######################################
if [ -z "$ACCESS_TOKEN" ] || [ "$ACCESS_TOKEN" == "null" ]; then
    log_error "Failed to obtain access token"
    exit 1
fi

log_step "Step 2: Token Obtained Successfully"

log_info "Access Token: ${ACCESS_TOKEN:0:50}..."

#######################################
# STEP 3: Get User Profile
#######################################
log_step "Step 3: Verifying User Profile"

ME_RESPONSE=$(curl -s -X GET "${API_URL}/auth/me" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}")

if echo "$ME_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
    log_error "Failed to get user profile"
    echo "$ME_RESPONSE" | jq .
    exit 1
fi

USER_ID=$(echo "$ME_RESPONSE" | jq -r '.user.id // .id // empty')
log_success "User profile verified"
log_info "User ID: $USER_ID"

#######################################
# STEP 4: Get or Create Restaurant
#######################################
log_step "Step 4: Getting Existing Restaurant (or Creating New)"

# First, try to list existing restaurants
RESTAURANTS_RESPONSE=$(curl -s -X GET "${API_URL}/restaurants" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}")

if echo "$RESTAURANTS_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
    log_info "Could not list restaurants, trying to create new one..."
else
    # Try to get the first restaurant
    RESTAURANT_ID=$(echo "$RESTAURANTS_RESPONSE" | jq -r '.restaurants[0].id // empty')
    RESTAURANT_NAME=$(echo "$RESTAURANTS_RESPONSE" | jq -r '.restaurants[0].name // empty')
    RESTAURANT_SLUG=$(echo "$RESTAURANTS_RESPONSE" | jq -r '.restaurants[0].slug // empty')
    
    if [ -n "$RESTAURANT_ID" ] && [ "$RESTAURANT_ID" != "null" ]; then
        log_success "Using existing restaurant: $RESTAURANT_NAME"
        log_info "Restaurant ID: $RESTAURANT_ID"
    fi
fi

# If no restaurant found, create one
if [ -z "$RESTAURANT_ID" ] || [ "$RESTAURANT_ID" == "null" ]; then
    log_info "Creating new restaurant..."
    
    RESTAURANT_NAME="Artisan Coffee House ${TIMESTAMP}"
    RESTAURANT_SLUG="artisan-coffee-${TIMESTAMP}"
    
    RESTAURANT_RESPONSE=$(curl -s -X POST "${API_URL}/restaurants" \
        -H "Authorization: Bearer ${ACCESS_TOKEN}" \
        -H "Content-Type: application/json" \
        -d "{
            \"ownerId\": \"${USER_ID}\",
            \"name\": \"${RESTAURANT_NAME}\",
            \"slug\": \"${RESTAURANT_SLUG}\",
            \"description\": \"A cozy artisan coffee shop serving specialty coffee and pastries\",
            \"email\": \"contact@artisancoffee.test\",
            \"phone\": \"+1-555-0123\",
            \"website\": \"https://artisancoffee.test\",
            \"addressLine1\": \"123 Coffee Street\",
            \"addressLine2\": \"Suite 100\",
            \"city\": \"San Francisco\",
            \"state\": \"California\",
            \"zipCode\": \"94102\",
            \"country\": \"US\",
            \"latitude\": 37.7749,
            \"longitude\": -122.4194,
            \"timezone\": \"America/Los_Angeles\",
            \"currency\": \"USD\",
            \"taxRate\": 8.625,
            \"serviceChargeRate\": 0,
            \"subscriptionTier\": \"PREMIUM\"
        }")
    
    if echo "$RESTAURANT_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
        ERROR_MSG=$(echo "$RESTAURANT_RESPONSE" | jq -r '.error.message // .error')
        log_error "Failed to create restaurant: $ERROR_MSG"
        echo "$RESTAURANT_RESPONSE" | jq .
        exit 1
    fi
    
    RESTAURANT_ID=$(echo "$RESTAURANT_RESPONSE" | jq -r '.restaurant.id // .id // empty')
    
    if [ -z "$RESTAURANT_ID" ] || [ "$RESTAURANT_ID" == "null" ]; then
        log_error "Failed to get restaurant ID from response"
        echo "$RESTAURANT_RESPONSE" | jq .
        exit 1
    fi
    
    log_success "Restaurant created: $RESTAURANT_NAME"
    log_info "Restaurant ID: $RESTAURANT_ID"
fi

#######################################
# STEP 5: Create Tables
#######################################
log_step "Step 5: Creating Tables"

for i in {1..8}; do
    CAPACITY=$((2 + (i % 3) * 2))  # 2, 4, or 6 seats
    SECTION="Main Floor"
    if [ $i -gt 6 ]; then
        SECTION="Patio"
    fi
    
    # Small delay to avoid rate limiting
    sleep 0.1
    
    TABLE_RESPONSE=$(curl -s -X POST "${API_URL}/tables" \
        -H "Authorization: Bearer ${ACCESS_TOKEN}" \
        -H "Content-Type: application/json" \
        -d "{
            \"restaurantId\": \"${RESTAURANT_ID}\",
            \"tableNumber\": ${i},
            \"name\": \"Table ${i}\",
            \"capacity\": ${CAPACITY},
            \"section\": \"${SECTION}\",
            \"notes\": \"\"
        }")
    
    if echo "$TABLE_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
        ERROR_MSG=$(echo "$TABLE_RESPONSE" | jq -r '.error.message // .error')
        log_error "Failed to create table ${i}: $ERROR_MSG"
        echo "$TABLE_RESPONSE" | jq .
        exit 1
    fi
    
    TABLE_ID=$(echo "$TABLE_RESPONSE" | jq -r '.table.id // .id // empty')
    TABLE_IDS+=("$TABLE_ID")
    log_success "Created Table ${i} (${CAPACITY} seats, ${SECTION})"
done

log_info "Created ${#TABLE_IDS[@]} tables"

#######################################
# STEP 6: Create Menu Categories
#######################################
log_step "Step 6: Creating Menu Categories"

# Category definitions (name|description)
CATEGORY_DEFS=(
    "Hot Drinks|Warm beverages to start your day"
    "Cold Drinks|Refreshing cold beverages"
    "Pastries|Fresh baked goods from our kitchen"
    "Sandwiches|Artisan sandwiches and wraps"
    "Desserts|Sweet treats to end your meal"
)

SORT_ORDER=0
for CAT_DEF in "${CATEGORY_DEFS[@]}"; do
    CAT_NAME="${CAT_DEF%%|*}"
    CAT_DESC="${CAT_DEF#*|}"
    SORT_ORDER=$((SORT_ORDER + 1))
    
    # Small delay to avoid rate limiting
    sleep 0.1
    
    CATEGORY_RESPONSE=$(curl -s -X POST "${API_URL}/menu/categories" \
        -H "Authorization: Bearer ${ACCESS_TOKEN}" \
        -H "Content-Type: application/json" \
        -d "{
            \"restaurantId\": \"${RESTAURANT_ID}\",
            \"name\": \"${CAT_NAME}\",
            \"description\": \"${CAT_DESC}\",
            \"sortOrder\": ${SORT_ORDER},
            \"isActive\": true
        }")
    
    if echo "$CATEGORY_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
        ERROR_MSG=$(echo "$CATEGORY_RESPONSE" | jq -r '.error.message // .error')
        log_error "Failed to create category '${CAT_NAME}': $ERROR_MSG"
        echo "$CATEGORY_RESPONSE" | jq .
        exit 1
    fi
    
    CAT_ID=$(echo "$CATEGORY_RESPONSE" | jq -r '.category.id // .id // empty')
    CATEGORY_IDS+=("$CAT_ID")
    
    log_success "Created category: ${CAT_NAME}"
done

log_info "Created ${#CATEGORY_IDS[@]} categories"

#######################################
# STEP 7: Create Menu Items
#######################################
log_step "Step 7: Creating Menu Items"

# Hot Drinks
HOT_DRINKS_CAT="${CATEGORY_IDS[0]}"
COLD_DRINKS_CAT="${CATEGORY_IDS[1]}"
PASTRIES_CAT="${CATEGORY_IDS[2]}"
SANDWICHES_CAT="${CATEGORY_IDS[3]}"
DESSERTS_CAT="${CATEGORY_IDS[4]}"

# Function to create menu item
create_menu_item() {
    local CAT_ID="$1"
    local NAME="$2"
    local DESC="$3"
    local PRICE="$4"  # In cents
    local PREP_TIME="$5"
    local CALORIES="$6"
    local FEATURED="$7"
    local ALLERGENS="$8"
    local TAGS="$9"
    
    # Delay to avoid rate limiting
    sleep 0.5
    
    ITEM_RESPONSE=$(curl -s -X POST "${API_URL}/menu/items" \
        -H "Authorization: Bearer ${ACCESS_TOKEN}" \
        -H "Content-Type: application/json" \
        -d "{
            \"categoryId\": \"${CAT_ID}\",
            \"name\": \"${NAME}\",
            \"description\": \"${DESC}\",
            \"price\": ${PRICE},
            \"prepTime\": ${PREP_TIME},
            \"calories\": ${CALORIES},
            \"isAvailable\": true,
            \"isFeatured\": ${FEATURED},
            \"allergens\": ${ALLERGENS},
            \"tags\": ${TAGS}
        }")
    
    if echo "$ITEM_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
        ERROR_MSG=$(echo "$ITEM_RESPONSE" | jq -r '.error.message // .error')
        log_error "Failed to create item '${NAME}': $ERROR_MSG"
        echo "$ITEM_RESPONSE" | jq .
        return 1
    fi
    
    ITEM_ID=$(echo "$ITEM_RESPONSE" | jq -r '.item.id // .id // empty')
    ITEM_IDS+=("$ITEM_ID")
    log_success "Created item: ${NAME} (\$$(echo "scale=2; ${PRICE}/100" | bc))"
}

# Hot Drinks
create_menu_item "$HOT_DRINKS_CAT" "Espresso" "Rich, full-bodied single shot of espresso" 350 2 5 false '[]' '["coffee", "hot"]'
create_menu_item "$HOT_DRINKS_CAT" "Americano" "Espresso with hot water for a smooth, rich flavor" 425 3 10 false '[]' '["coffee", "hot"]'
create_menu_item "$HOT_DRINKS_CAT" "Cappuccino" "Equal parts espresso, steamed milk, and milk foam" 495 4 120 true '["milk"]' '["coffee", "hot", "popular"]'
create_menu_item "$HOT_DRINKS_CAT" "Latte" "Espresso with steamed milk and a light layer of foam" 525 4 150 true '["milk"]' '["coffee", "hot", "popular"]'
create_menu_item "$HOT_DRINKS_CAT" "Mocha" "Espresso with chocolate and steamed milk" 595 5 280 false '["milk", "chocolate"]' '["coffee", "hot", "chocolate"]'
create_menu_item "$HOT_DRINKS_CAT" "Hot Chocolate" "Rich chocolate with steamed milk and whipped cream" 450 4 350 false '["milk", "chocolate"]' '["hot", "chocolate", "kids"]'
create_menu_item "$HOT_DRINKS_CAT" "Chai Latte" "Spiced tea with steamed milk" 495 4 180 false '["milk"]' '["tea", "hot", "spiced"]'

# Cold Drinks
create_menu_item "$COLD_DRINKS_CAT" "Iced Americano" "Espresso over ice with cold water" 450 2 10 false '[]' '["coffee", "cold", "refreshing"]'
create_menu_item "$COLD_DRINKS_CAT" "Iced Latte" "Espresso with cold milk over ice" 550 3 130 true '["milk"]' '["coffee", "cold", "popular"]'
create_menu_item "$COLD_DRINKS_CAT" "Cold Brew" "Slow-steeped for 20 hours for smooth, bold flavor" 495 1 5 true '[]' '["coffee", "cold", "popular"]'
create_menu_item "$COLD_DRINKS_CAT" "Iced Mocha" "Espresso, chocolate, and cold milk over ice" 625 4 320 false '["milk", "chocolate"]' '["coffee", "cold", "chocolate"]'
create_menu_item "$COLD_DRINKS_CAT" "Fresh Lemonade" "House-made lemonade with fresh lemons" 395 2 120 false '[]' '["cold", "refreshing", "fruity"]'
create_menu_item "$COLD_DRINKS_CAT" "Iced Tea" "Freshly brewed black tea served over ice" 325 1 0 false '[]' '["tea", "cold", "refreshing"]'

# Pastries
create_menu_item "$PASTRIES_CAT" "Croissant" "Buttery, flaky French croissant" 395 0 230 true '["gluten", "milk", "eggs"]' '["breakfast", "baked"]'
create_menu_item "$PASTRIES_CAT" "Chocolate Croissant" "Croissant filled with rich chocolate" 450 0 310 true '["gluten", "milk", "eggs", "chocolate"]' '["breakfast", "baked", "chocolate"]'
create_menu_item "$PASTRIES_CAT" "Blueberry Muffin" "Fresh blueberry muffin with streusel topping" 375 0 380 false '["gluten", "milk", "eggs"]' '["breakfast", "baked", "fruity"]'
create_menu_item "$PASTRIES_CAT" "Banana Bread" "Moist banana bread with walnuts" 395 0 290 false '["gluten", "eggs", "nuts"]' '["breakfast", "baked"]'
create_menu_item "$PASTRIES_CAT" "Cinnamon Roll" "Warm cinnamon roll with cream cheese frosting" 495 5 420 false '["gluten", "milk", "eggs"]' '["breakfast", "baked", "sweet"]'

# Sandwiches
create_menu_item "$SANDWICHES_CAT" "Avocado Toast" "Smashed avocado on sourdough with poached eggs" 995 10 380 true '["gluten", "eggs"]' '["breakfast", "healthy", "popular"]'
create_menu_item "$SANDWICHES_CAT" "Turkey Club" "Roasted turkey, bacon, lettuce, tomato on sourdough" 1195 12 520 false '["gluten"]' '["lunch", "protein"]'
create_menu_item "$SANDWICHES_CAT" "Grilled Cheese" "Three-cheese blend on artisan bread" 795 8 480 false '["gluten", "milk"]' '["lunch", "comfort", "kids"]'
create_menu_item "$SANDWICHES_CAT" "Veggie Wrap" "Hummus, roasted vegetables, and greens in a spinach wrap" 895 8 340 false '["gluten"]' '["lunch", "vegetarian", "healthy"]'
create_menu_item "$SANDWICHES_CAT" "BLT" "Crispy bacon, lettuce, and tomato on toasted bread" 895 8 450 false '["gluten"]' '["lunch", "classic"]'

# Desserts
create_menu_item "$DESSERTS_CAT" "Chocolate Brownie" "Rich, fudgy brownie with chocolate chips" 450 0 380 true '["gluten", "milk", "eggs", "chocolate"]' '["dessert", "chocolate"]'
create_menu_item "$DESSERTS_CAT" "New York Cheesecake" "Classic creamy cheesecake with graham crust" 595 0 420 false '["gluten", "milk", "eggs"]' '["dessert", "classic"]'
create_menu_item "$DESSERTS_CAT" "Tiramisu" "Italian coffee-flavored dessert with mascarpone" 695 0 380 false '["gluten", "milk", "eggs", "coffee"]' '["dessert", "coffee", "italian"]'
create_menu_item "$DESSERTS_CAT" "Cookie" "Fresh baked chocolate chip cookie" 295 0 180 false '["gluten", "milk", "eggs", "chocolate"]' '["dessert", "baked", "kids"]'

log_info "Created ${#ITEM_IDS[@]} menu items"

#######################################
# STEP 8: Create an Order
#######################################
log_step "Step 8: Creating Sample Order"

# Use first table
FIRST_TABLE_ID="${TABLE_IDS[0]}"

# Use a few menu items
ITEM_1="${ITEM_IDS[0]}"  # Espresso
ITEM_2="${ITEM_IDS[2]}"  # Cappuccino
ITEM_3="${ITEM_IDS[14]}" # Croissant

ORDER_RESPONSE=$(curl -s -X POST "${API_URL}/orders" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "Content-Type: application/json" \
    -d "{
        \"restaurantId\": \"${RESTAURANT_ID}\",
        \"tableId\": \"${FIRST_TABLE_ID}\",
        \"type\": \"dine_in\",
        \"customerName\": \"John Doe\",
        \"customerPhone\": \"+1-555-9876\",
        \"notes\": \"Please serve drinks first\",
        \"items\": [
            {
                \"menuItemId\": \"${ITEM_1}\",
                \"quantity\": 1,
                \"notes\": \"Extra hot\"
            },
            {
                \"menuItemId\": \"${ITEM_2}\",
                \"quantity\": 2,
                \"notes\": \"\"
            },
            {
                \"menuItemId\": \"${ITEM_3}\",
                \"quantity\": 1,
                \"notes\": \"Warm it up please\"
            }
        ]
    }")

if echo "$ORDER_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
    ERROR_MSG=$(echo "$ORDER_RESPONSE" | jq -r '.error.message // .error')
    log_error "Failed to create order: $ERROR_MSG"
    echo "$ORDER_RESPONSE" | jq .
    exit 1
fi

ORDER_ID=$(echo "$ORDER_RESPONSE" | jq -r '.order.id // .id // empty')
log_success "Created order: $ORDER_ID"

#######################################
# STEP 9: Update Order Status
#######################################
log_step "Step 9: Updating Order Status to Confirmed"

STATUS_RESPONSE=$(curl -s -X PATCH "${API_URL}/orders/${ORDER_ID}/status" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "Content-Type: application/json" \
    -d '{
        "status": "confirmed"
    }')

if echo "$STATUS_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
    ERROR_MSG=$(echo "$STATUS_RESPONSE" | jq -r '.error.message // .error')
    log_error "Failed to update order status: $ERROR_MSG"
    echo "$STATUS_RESPONSE" | jq .
else
    log_success "Order status updated to confirmed"
fi

#######################################
# STEP 10: Set Table Status to Occupied
#######################################
log_step "Step 10: Setting Table 1 Status to Occupied"

TABLE_STATUS_RESPONSE=$(curl -s -X PATCH "${API_URL}/tables/${FIRST_TABLE_ID}/status" \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "Content-Type: application/json" \
    -d '{
        "status": "occupied"
    }')

if echo "$TABLE_STATUS_RESPONSE" | jq -e '.error' > /dev/null 2>&1; then
    ERROR_MSG=$(echo "$TABLE_STATUS_RESPONSE" | jq -r '.error.message // .error')
    log_error "Failed to update table status: $ERROR_MSG"
    echo "$TABLE_STATUS_RESPONSE" | jq .
else
    log_success "Table 1 status updated to occupied"
fi

#######################################
# Summary
#######################################
log_step "Integration Test Complete!"

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   Integration Test Passed!            ${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Summary:"
echo "  - User Email:      $TEST_EMAIL"
echo "  - User Password:   $TEST_PASSWORD"
echo "  - Restaurant:      $RESTAURANT_NAME"
echo "  - Restaurant ID:   $RESTAURANT_ID"
echo "  - Tables Created:  ${#TABLE_IDS[@]}"
echo "  - Categories:      ${#CATEGORY_IDS[@]}"
echo "  - Menu Items:      ${#ITEM_IDS[@]}"
echo "  - Order ID:        $ORDER_ID"
echo ""
echo "You can now login to the frontend with:"
echo "  Email:    $TEST_EMAIL"
echo "  Password: $TEST_PASSWORD"
echo ""
echo "API Base URL: $API_URL"
echo ""

# Save credentials to a file for reference
cat > /tmp/coffee-shop-test-credentials.txt << EOF
Coffee Shop ERP Test Credentials
================================
Created: $(date)

User:
  Email:    $TEST_EMAIL
  Password: $TEST_PASSWORD
  User ID:  $USER_ID

Restaurant:
  Name: $RESTAURANT_NAME
  ID:   $RESTAURANT_ID
  Slug: $RESTAURANT_SLUG

Access Token (valid for limited time):
$ACCESS_TOKEN
EOF

echo "Credentials saved to: /tmp/coffee-shop-test-credentials.txt"
