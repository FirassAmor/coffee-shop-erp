package middleware

import (
	"net/http"
	"strings"

	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/gin-gonic/gin"
)

// AdminAuth validates admin JWT tokens and sets admin context values.
func AdminAuth(jwtService *security.JWTService) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("missing authorization header"),
			})
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || !strings.EqualFold(parts[0], "bearer") { //nolint:goconst // local bearer check
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("invalid authorization header format"),
			})
			return
		}

		claims, err := jwtService.ValidateAdminToken(parts[1])
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("invalid or expired admin token"),
			})
			return
		}

		c.Set("admin_id", claims.AdminID)
		c.Set("admin_email", claims.Email)
		c.Next()
	}
}
