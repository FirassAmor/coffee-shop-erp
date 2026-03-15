// Package errors provides custom error types with error codes for the application.
// All errors include a code, message, and optional details for structured error handling.
package errors

import (
	"errors"
	"fmt"
	"net/http"
)

// Error codes for different error categories.
// Codes are structured as: CATEGORY_SPECIFIC_ERROR
const (
	// General errors (1xxx)
	CodeInternal    = "INTERNAL_ERROR"
	CodeValidation  = "VALIDATION_ERROR"
	CodeNotFound    = "NOT_FOUND"
	CodeConflict    = "CONFLICT"
	CodeBadRequest  = "BAD_REQUEST"
	CodeTimeout     = "TIMEOUT"
	CodeServiceDown = "SERVICE_UNAVAILABLE"

	// Authentication errors (2xxx)
	CodeUnauthorized       = "UNAUTHORIZED"
	CodeForbidden          = "FORBIDDEN"
	CodeTokenExpired       = "TOKEN_EXPIRED"
	CodeTokenInvalid       = "TOKEN_INVALID"
	CodeInvalidCredentials = "INVALID_CREDENTIALS" //nolint:gosec // not an actual credential
	CodeAccountLocked      = "ACCOUNT_LOCKED"

	// User errors (3xxx)
	CodeUserNotFound    = "USER_NOT_FOUND"
	CodeUserExists      = "USER_ALREADY_EXISTS"
	CodeUserDisabled    = "USER_DISABLED"
	CodeInvalidPassword = "INVALID_PASSWORD"

	// Restaurant errors (4xxx)
	CodeRestaurantNotFound = "RESTAURANT_NOT_FOUND"
	CodeRestaurantClosed   = "RESTAURANT_CLOSED"

	// Menu errors (5xxx)
	CodeMenuNotFound     = "MENU_NOT_FOUND"
	CodeItemNotFound     = "ITEM_NOT_FOUND"
	CodeItemUnavailable  = "ITEM_UNAVAILABLE"
	CodeCategoryNotFound = "CATEGORY_NOT_FOUND"

	// Order errors (6xxx)
	CodeOrderNotFound  = "ORDER_NOT_FOUND"
	CodeOrderCancelled = "ORDER_CANCELED" //nolint:misspell // kept for API compat
	CodeOrderInvalid   = "ORDER_INVALID"
	CodeEmptyCart      = "EMPTY_CART"

	// Table errors (7xxx)
	CodeTableNotFound = "TABLE_NOT_FOUND"
	CodeTableOccupied = "TABLE_OCCUPIED"
	CodeInvalidQRCode = "INVALID_QR_CODE"

	// Database errors (8xxx)
	CodeDBConnection  = "DB_CONNECTION_ERROR"
	CodeDBQuery       = "DB_QUERY_ERROR"
	CodeDBTransaction = "DB_TRANSACTION_ERROR"

	// Rate limiting (9xxx)
	CodeRateLimited = "RATE_LIMITED"

	// Access scheduling errors
	CodeAccessNotYetActive = "ACCESS_NOT_YET_ACTIVE"
	CodeAccessExpired      = "ACCESS_EXPIRED"

	// Sign-up errors
	CodeEmailAlreadyExists    = "EMAIL_ALREADY_EXISTS"
	CodeRestaurantNameTaken   = "RESTAURANT_NAME_TAKEN"
	CodeDomainNotAllowed      = "DOMAIN_NOT_ALLOWED"
	CodeAccountSuspended      = "ACCOUNT_SUSPENDED"
	CodeEmailNotVerified      = "EMAIL_NOT_VERIFIED"
	CodeWeakPassword          = "WEAK_PASSWORD"
	CodeTooManySignupAttempts = "TOO_MANY_SIGNUP_ATTEMPTS"
)

// AppError represents an application error with code, message, and HTTP status.
type AppError struct {
	Code       string      `json:"code"`
	Message    string      `json:"message"`
	Details    interface{} `json:"details,omitempty"`
	HTTPStatus int         `json:"-"`
	Err        error       `json:"-"`
}

// Error implements the error interface.
func (e *AppError) Error() string {
	if e.Err != nil {
		return fmt.Sprintf("%s: %s: %v", e.Code, e.Message, e.Err)
	}
	return fmt.Sprintf("%s: %s", e.Code, e.Message)
}

// Unwrap returns the wrapped error for use with errors.Is and errors.As.
func (e *AppError) Unwrap() error {
	return e.Err
}

// WithDetails adds details to the error.
func (e *AppError) WithDetails(details interface{}) *AppError {
	e.Details = details
	return e
}

// WithError wraps an underlying error.
func (e *AppError) WithError(err error) *AppError {
	e.Err = err
	return e
}

// New creates a new AppError with the given code and message.
func New(code, message string) *AppError {
	return &AppError{
		Code:       code,
		Message:    message,
		HTTPStatus: codeToHTTPStatus(code),
	}
}

// Wrap wraps an existing error with an AppError.
// If only 2 arguments are provided, uses CodeInternal as the default code.
func Wrap(err error, message string, code ...string) *AppError {
	errorCode := CodeInternal
	if len(code) > 0 {
		errorCode = code[0]
	}
	return &AppError{
		Code:       errorCode,
		Message:    message,
		HTTPStatus: codeToHTTPStatus(errorCode),
		Err:        err,
	}
}

// codeToHTTPStatus maps error codes to HTTP status codes.
func codeToHTTPStatus(code string) int {
	switch code {
	case CodeValidation, CodeBadRequest, CodeEmptyCart, CodeOrderInvalid, CodeWeakPassword, CodeDomainNotAllowed:
		return http.StatusBadRequest
	case CodeUnauthorized, CodeTokenExpired, CodeTokenInvalid, CodeInvalidCredentials:
		return http.StatusUnauthorized
	case CodeForbidden, CodeUserDisabled, CodeAccountLocked, CodeAccessNotYetActive, CodeAccessExpired:
		return http.StatusForbidden
	case CodeNotFound, CodeUserNotFound, CodeRestaurantNotFound, CodeMenuNotFound,
		CodeItemNotFound, CodeOrderNotFound, CodeTableNotFound, CodeCategoryNotFound:
		return http.StatusNotFound
	case CodeAccountSuspended, CodeEmailNotVerified:
		return http.StatusForbidden
	case CodeConflict, CodeUserExists, CodeTableOccupied, CodeEmailAlreadyExists, CodeRestaurantNameTaken:
		return http.StatusConflict
	case CodeRateLimited, CodeTooManySignupAttempts:
		return http.StatusTooManyRequests
	case CodeTimeout:
		return http.StatusGatewayTimeout
	case CodeServiceDown, CodeDBConnection:
		return http.StatusServiceUnavailable
	default:
		return http.StatusInternalServerError
	}
}

// Common error constructors for convenience.

// Internal creates an internal server error.
func Internal(message string) *AppError {
	return New(CodeInternal, message)
}

// Validation creates a validation error.
// Can be called with 1 arg (message) or 2 args (field, message).
func Validation(args ...string) *AppError {
	var message string
	if len(args) == 1 {
		message = args[0]
	} else if len(args) >= 2 {
		message = fmt.Sprintf("%s: %s", args[0], args[1])
	} else {
		message = "validation error"
	}
	return New(CodeValidation, message)
}

// NotFound creates a not found error.
// Can be called with 1 arg (resource) or 3 args (resource, field, value).
func NotFound(args ...string) *AppError {
	var message string
	if len(args) == 1 {
		message = fmt.Sprintf("%s not found", args[0])
	} else if len(args) >= 3 {
		message = fmt.Sprintf("%s with %s '%s' not found", args[0], args[1], args[2])
	} else {
		message = "resource not found"
	}
	return New(CodeNotFound, message)
}

// Conflict creates a conflict error.
// Can be called with 1 arg (message) or 3 args (resource, field, value).
func Conflict(args ...string) *AppError {
	var message string
	if len(args) == 1 {
		message = args[0]
	} else if len(args) >= 3 {
		message = fmt.Sprintf("%s with %s '%s' already exists", args[0], args[1], args[2])
	} else {
		message = "resource conflict"
	}
	return New(CodeConflict, message)
}

// BadRequest creates a bad request error.
func BadRequest(message string) *AppError {
	return New(CodeBadRequest, message)
}

// Unauthorized creates an unauthorized error.
func Unauthorized(message string) *AppError {
	return New(CodeUnauthorized, message)
}

// Forbidden creates a forbidden error.
func Forbidden(message string) *AppError {
	return New(CodeForbidden, message)
}

// UserNotFound creates a user not found error.
func UserNotFound() *AppError {
	return New(CodeUserNotFound, "user not found")
}

// UserExists creates a user already exists error.
func UserExists() *AppError {
	return New(CodeUserExists, "user with this email already exists")
}

// InvalidCredentials creates an invalid credentials error.
func InvalidCredentials() *AppError {
	return New(CodeInvalidCredentials, "invalid email or password")
}

// TokenExpired creates a token expired error.
func TokenExpired() *AppError {
	return New(CodeTokenExpired, "authentication token has expired")
}

// TokenInvalid creates an invalid token error.
func TokenInvalid() *AppError {
	return New(CodeTokenInvalid, "invalid authentication token")
}

// RateLimited creates a rate limited error.
// Can be called with 0 args (default message) or 1 arg (custom message).
func RateLimited(message ...string) *AppError {
	msg := "too many requests, please try again later"
	if len(message) > 0 {
		msg = message[0]
	}
	return New(CodeRateLimited, msg)
}

// DBError creates a database error.
func DBError(err error) *AppError {
	return Wrap(err, CodeDBQuery, "database operation failed")
}

// EmailAlreadyExists creates an email already exists error.
func EmailAlreadyExists() *AppError {
	return New(CodeEmailAlreadyExists, "an account with this email already exists")
}

// RestaurantNameTaken creates a restaurant name taken error.
func RestaurantNameTaken() *AppError {
	return New(CodeRestaurantNameTaken, "this restaurant name is already registered")
}

// DomainNotAllowed creates a blocked domain error.
func DomainNotAllowed() *AppError {
	return New(CodeDomainNotAllowed, "please use a permanent email address")
}

// AccountSuspended creates an account suspended error.
func AccountSuspended() *AppError {
	return New(CodeAccountSuspended, "this account has been suspended, please contact support")
}

// EmailNotVerified creates an email not verified error.
func EmailNotVerified() *AppError {
	return New(CodeEmailNotVerified, "please verify your email before logging in")
}

// WeakPassword creates a weak password error.
func WeakPassword(message string) *AppError {
	return New(CodeWeakPassword, message)
}

// TooManySignupAttempts creates a signup rate limit error.
func TooManySignupAttempts() *AppError {
	return New(CodeTooManySignupAttempts, "too many signup attempts, please wait before trying again")
}

// AccessNotYetActive creates an access not yet active error.
func AccessNotYetActive(message string) *AppError {
	return New(CodeAccessNotYetActive, message)
}

// AccessExpired creates an access expired error.
func AccessExpired(message string) *AppError {
	return New(CodeAccessExpired, message)
}

// IsAppError checks if an error is an AppError.
func IsAppError(err error) bool {
	var appErr *AppError
	return errors.As(err, &appErr)
}

// GetAppError extracts an AppError from an error chain.
func GetAppError(err error) *AppError {
	var appErr *AppError
	if errors.As(err, &appErr) {
		return appErr
	}
	return nil
}

// GetHTTPStatus returns the HTTP status code for an error.
// Returns 500 for non-AppError types.
func GetHTTPStatus(err error) int {
	if appErr := GetAppError(err); appErr != nil {
		return appErr.HTTPStatus
	}
	return http.StatusInternalServerError
}

// ToAppError attempts to convert an error to an AppError.
// Returns the AppError and true if successful, nil and false otherwise.
func ToAppError(err error) (*AppError, bool) {
	if err == nil {
		return nil, false
	}
	appErr := GetAppError(err)
	return appErr, appErr != nil
}
