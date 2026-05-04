"""
Swagger UI route — serves interactive API documentation at /api/docs
"""
from flask import Blueprint, jsonify

swagger_bp = Blueprint('swagger', __name__)

OPENAPI_SPEC = {
    "openapi": "3.0.3",
    "info": {
        "title": "Telecom Dealer API",
        "description": (
            "REST API for the Telecom Dealer Application. "
            "Supports authentication, product catalogue, cart management, "
            "availability & credit checks, order placement and contract signing."
        ),
        "version": "1.0.0",
        "contact": {"name": "Telecom Dealer Support", "email": "support@telecomdealer.example"}
    },
    "servers": [{"url": "http://localhost:5000/api", "description": "Local development server"}],
    "components": {
        "securitySchemes": {
            "bearerAuth": {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT",
                "description": "JWT token obtained from /api/login"
            }
        },
        "schemas": {
            "Error": {
                "type": "object",
                "properties": {"error": {"type": "string"}}
            },
            "LoginRequest": {
                "type": "object",
                "required": ["username", "password"],
                "properties": {
                    "username": {"type": "string", "example": "user"},
                    "password": {"type": "string", "example": "password"}
                }
            },
            "RegisterRequest": {
                "type": "object",
                "required": ["username", "password", "email"],
                "properties": {
                    "username": {"type": "string"},
                    "password": {"type": "string"},
                    "email": {"type": "string", "format": "email"},
                    "user_type": {"type": "string", "enum": ["customer", "dealer"], "default": "customer"}
                }
            },
            "User": {
                "type": "object",
                "properties": {
                    "user_id": {"type": "integer"},
                    "username": {"type": "string"},
                    "email": {"type": "string"},
                    "user_type": {"type": "string"}
                }
            },
            "AuthResponse": {
                "type": "object",
                "properties": {
                    "token": {"type": "string"},
                    "user": {"$ref": "#/components/schemas/User"}
                }
            },
            "Product": {
                "type": "object",
                "properties": {
                    "product_id": {"type": "integer"},
                    "product_name": {"type": "string"},
                    "category_name": {"type": "string"},
                    "product_type": {"type": "string"},
                    "description": {"type": "string"},
                    "variants": {"type": "array", "items": {"$ref": "#/components/schemas/Variant"}},
                    "campaigns": {"type": "array", "items": {"type": "object"}},
                    "configurations": {"type": "object"}
                }
            },
            "Variant": {
                "type": "object",
                "properties": {
                    "variant_id": {"type": "integer"},
                    "variant_name": {"type": "string"},
                    "speed": {"type": "string"},
                    "technology": {"type": "string"},
                    "base_price": {"type": "number"},
                    "billing_cycle": {"type": "string"},
                    "currency_code": {"type": "string"}
                }
            },
            "CartItem": {
                "type": "object",
                "properties": {
                    "product_id": {"type": "integer"},
                    "variant_id": {"type": "integer"},
                    "quantity": {"type": "integer", "default": 1},
                    "currency": {"type": "string", "default": "EUR"}
                }
            },
            "AvailabilityRequest": {
                "type": "object",
                "required": ["street", "city", "postal_code"],
                "properties": {
                    "street": {"type": "string", "example": "Mannerheimintie 1"},
                    "city": {"type": "string", "example": "Helsinki"},
                    "postal_code": {"type": "string", "example": "00100"},
                    "country": {"type": "string", "example": "Finland"},
                    "product_id": {"type": "integer", "nullable": True}
                }
            },
            "CreditCheckRequest": {
                "type": "object",
                "properties": {
                    "ssn": {"type": "string", "description": "For individual customers (>5 alphanumeric chars)"},
                    "company_code": {"type": "string", "description": "For dealer users (>5 alphanumeric chars)"}
                }
            },
            "OrderRequest": {
                "type": "object",
                "properties": {
                    "currency": {"type": "string", "default": "EUR"},
                    "address": {"type": "object"}
                }
            },
            "Order": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "integer"},
                    "total": {"type": "number"},
                    "subtotal": {"type": "number"},
                    "discount_info": {"type": "object", "nullable": True},
                    "campaign_discount": {"type": "number"}
                }
            }
        }
    },
    "security": [{"bearerAuth": []}],
    "paths": {
        "/login": {
            "post": {
                "tags": ["Authentication"],
                "summary": "Login and obtain JWT token",
                "security": [],
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/LoginRequest"}}}},
                "responses": {
                    "200": {"description": "Login successful", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AuthResponse"}}}},
                    "401": {"description": "Invalid credentials", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Error"}}}}
                }
            }
        },
        "/register": {
            "post": {
                "tags": ["Authentication"],
                "summary": "Register a new user account",
                "security": [],
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/RegisterRequest"}}}},
                "responses": {
                    "201": {"description": "User created", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AuthResponse"}}}},
                    "409": {"description": "Username or email taken"}
                }
            }
        },
        "/me": {
            "get": {
                "tags": ["Authentication"],
                "summary": "Get current authenticated user profile",
                "responses": {
                    "200": {"description": "User profile", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/User"}}}},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/categories": {
            "get": {
                "tags": ["Products"],
                "summary": "List all product categories",
                "security": [],
                "responses": {
                    "200": {"description": "List of categories", "content": {"application/json": {"schema": {"type": "array", "items": {"type": "object", "properties": {"category_id": {"type": "integer"}, "category_name": {"type": "string"}}}}}}}
                }
            }
        },
        "/products": {
            "get": {
                "tags": ["Products"],
                "summary": "List all active products with variants and pricing",
                "security": [],
                "parameters": [
                    {"name": "category_id", "in": "query", "schema": {"type": "integer"}, "description": "Filter by category"},
                    {"name": "currency", "in": "query", "schema": {"type": "string", "default": "EUR"}, "description": "Currency code for pricing"}
                ],
                "responses": {
                    "200": {"description": "List of products", "content": {"application/json": {"schema": {"type": "array", "items": {"$ref": "#/components/schemas/Product"}}}}}
                }
            }
        },
        "/products/{product_id}": {
            "get": {
                "tags": ["Products"],
                "summary": "Get a single product by ID",
                "security": [],
                "parameters": [
                    {"name": "product_id", "in": "path", "required": True, "schema": {"type": "integer"}},
                    {"name": "currency", "in": "query", "schema": {"type": "string", "default": "EUR"}}
                ],
                "responses": {
                    "200": {"description": "Product details", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Product"}}}},
                    "404": {"description": "Product not found"}
                }
            }
        },
        "/campaigns": {
            "get": {
                "tags": ["Products"],
                "summary": "List all active campaigns and promotions",
                "security": [],
                "responses": {
                    "200": {"description": "Active campaigns"}
                }
            }
        },
        "/bundles": {
            "get": {
                "tags": ["Products"],
                "summary": "List product bundles with discount info",
                "security": [],
                "responses": {
                    "200": {"description": "Product bundles"}
                }
            }
        },
        "/cart": {
            "get": {
                "tags": ["Cart"],
                "summary": "Get current user's active cart",
                "responses": {
                    "200": {"description": "Cart contents with items and totals"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/cart/add": {
            "post": {
                "tags": ["Cart"],
                "summary": "Add a product variant to the cart",
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/CartItem"}}}},
                "responses": {
                    "200": {"description": "Item added to cart"},
                    "400": {"description": "Missing product/variant"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/cart/remove/{item_id}": {
            "delete": {
                "tags": ["Cart"],
                "summary": "Remove an item from the cart",
                "parameters": [{"name": "item_id", "in": "path", "required": True, "schema": {"type": "integer"}}],
                "responses": {
                    "200": {"description": "Item removed"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/cart/discount": {
            "post": {
                "tags": ["Cart"],
                "summary": "Apply a discount code to the cart",
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"type": "object", "properties": {"code": {"type": "string", "example": "WELCOME10"}}}}}},
                "responses": {
                    "200": {"description": "Discount applied"},
                    "400": {"description": "Invalid or expired code"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/check-availability": {
            "post": {
                "tags": ["Checkout"],
                "summary": "Check service availability at a given address",
                "security": [],
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/AvailabilityRequest"}}}},
                "responses": {
                    "200": {"description": "Availability result", "content": {"application/json": {"schema": {"type": "object", "properties": {"available": {"type": "boolean"}, "address_id": {"type": "integer"}, "message": {"type": "string"}}}}}},
                    "400": {"description": "Missing required address fields"}
                }
            }
        },
        "/credit-check": {
            "post": {
                "tags": ["Checkout"],
                "summary": "Perform identity / credit verification",
                "description": "Requires SSN (for customers) or company_code (for dealers). Input must contain more than 5 alphanumeric characters for OKAY response.",
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/CreditCheckRequest"}}}},
                "responses": {
                    "200": {"description": "Credit approved", "content": {"application/json": {"schema": {"type": "object", "properties": {"status": {"type": "string", "example": "approved"}, "message": {"type": "string"}}}}}},
                    "400": {"description": "SSN or company code required"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/create-order": {
            "post": {
                "tags": ["Orders"],
                "summary": "Create an order from the current cart",
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OrderRequest"}}}},
                "responses": {
                    "200": {"description": "Order created", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Order"}}}},
                    "400": {"description": "No active cart or cart is empty"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/contract/summary": {
            "get": {
                "tags": ["Orders"],
                "summary": "Get contract summary for an order",
                "parameters": [{"name": "order_id", "in": "query", "required": True, "schema": {"type": "integer"}}],
                "responses": {
                    "200": {"description": "Contract and order details"},
                    "404": {"description": "Contract not found"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/contract/sign": {
            "post": {
                "tags": ["Orders"],
                "summary": "Sign the contract and complete the order",
                "requestBody": {"required": True, "content": {"application/json": {"schema": {"type": "object", "properties": {"order_id": {"type": "integer"}}}}}},
                "responses": {
                    "200": {"description": "Contract signed, order completed"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/orders": {
            "get": {
                "tags": ["Orders"],
                "summary": "List all orders for the authenticated user",
                "responses": {
                    "200": {"description": "List of orders"},
                    "401": {"description": "Unauthorized"}
                }
            }
        },
        "/ai/config": {
            "get": {
                "tags": ["AI Assistant"],
                "summary": "Get AI assistant configuration (languages, provider)",
                "security": [],
                "responses": {
                    "200": {"description": "AI config", "content": {"application/json": {"schema": {
                        "type": "object",
                        "properties": {
                            "provider":            {"type": "string", "example": "ollama"},
                            "supported_languages": {"type": "array", "items": {"type": "string"}, "example": ["en","fi","sv","no"]},
                            "language_names":      {"type": "object", "example": {"en": "English", "fi": "Finnish (Suomi)"}}
                        }
                    }}}}
                }
            }
        },
        "/ai/chat": {
            "post": {
                "tags": ["AI Assistant"],
                "summary": "Multi-turn multilingual AI chat — can add items to cart",
                "description": (
                    "Send a message to the AI assistant with optional conversation history. "
                    "The assistant supports English, Finnish, Swedish, and Norwegian (configurable). "
                    "If the AI decides to add products to the cart, `cart_actions` will be populated."
                ),
                "requestBody": {"required": True, "content": {"application/json": {"schema": {
                    "type": "object",
                    "required": ["message"],
                    "properties": {
                        "message":  {"type": "string", "example": "What 5G plans do you have?"},
                        "language": {"type": "string", "enum": ["en","fi","sv","no"], "default": "en"},
                        "history":  {
                            "type": "array",
                            "description": "Previous conversation turns (role: user | assistant)",
                            "items": {"type": "object", "properties": {
                                "role":    {"type": "string", "enum": ["user","assistant"]},
                                "content": {"type": "string"}
                            }}
                        },
                        "cart_action_result": {"type": "string", "description": "Feedback from previous cart action"}
                    }
                }}}},
                "responses": {
                    "200": {"description": "AI reply with optional cart actions", "content": {"application/json": {"schema": {
                        "type": "object",
                        "properties": {
                            "reply":        {"type": "string"},
                            "language":     {"type": "string"},
                            "cart_actions": {
                                "type": "array",
                                "items": {"type": "object", "properties": {
                                    "action":       {"type": "string", "example": "add_to_cart"},
                                    "product_id":   {"type": "integer"},
                                    "variant_id":   {"type": "integer"},
                                    "product_name": {"type": "string"},
                                    "price":        {"type": "number"},
                                    "currency":     {"type": "string"}
                                }}
                            }
                        }
                    }}}},
                    "401": {"description": "Unauthorized"},
                    "503": {"description": "LLM provider unavailable"}
                }
            }
        },
        "/ai/ask": {
            "post": {
                "tags": ["AI Assistant"],
                "summary": "Legacy single-turn AI query (use /ai/chat instead)",
                "requestBody": {"required": True, "content": {"application/json": {"schema": {
                    "type": "object", "properties": {"query": {"type": "string"}}
                }}}},
                "responses": {
                    "200": {"description": "AI response", "content": {"application/json": {"schema": {
                        "type": "object", "properties": {"response": {"type": "string"}}
                    }}}},
                    "401": {"description": "Unauthorized"}
                }
            }
        }
    },
    "tags": [
        {"name": "Authentication", "description": "Login, register and user profile"},
        {"name": "Products", "description": "Product catalogue, categories, campaigns and bundles"},
        {"name": "Cart", "description": "Shopping cart management and discount codes"},
        {"name": "Checkout", "description": "Address availability and credit/identity verification"},
        {"name": "Orders", "description": "Order creation, contract signing and order history"},
        {"name": "AI Assistant", "description": "AI-powered telecom product assistant"},
    ]
}


@swagger_bp.route('/openapi.json', methods=['GET'])
def openapi_spec():
    """Serve the raw OpenAPI 3.0 JSON spec."""
    return jsonify(OPENAPI_SPEC)


@swagger_bp.route('/docs', methods=['GET'])
def swagger_ui():
    """Serve Swagger UI — interactive API documentation."""
    html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Telecom Dealer API — Swagger UI</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui.css" />
  <style>
    body { margin: 0; background: #f8fafc; }
    .topbar { display: none !important; }
    #swagger-ui { max-width: 1280px; margin: 0 auto; padding: 20px; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIBundle.SwaggerUIStandalonePreset],
        layout: 'BaseLayout',
        deepLinking: true,
        defaultModelsExpandDepth: 1,
        defaultModelExpandDepth: 1,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
        requestInterceptor: (request) => {
          // Auto-inject Bearer token from localStorage if present
          const token = localStorage.getItem('telecom_token');
          if (token && !request.headers['Authorization']) {
            request.headers['Authorization'] = 'Bearer ' + token;
          }
          return request;
        }
      });
    };
  </script>
</body>
</html>"""
    return html, 200, {'Content-Type': 'text/html'}
