import jwt from "jsonwebtoken"

/**
 * JWT authentication middleware
 * Verifies Bearer token from Authorization header
 * Returns 401 if missing or invalid
 */
const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access denied. No token provided.",
      })
    }

    const token = authHeader.split(" ")[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    req.owner = decoded // { role: "owner", iat, exp }
    next()
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    })
  }
}

export default authMiddleware
