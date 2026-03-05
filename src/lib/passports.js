import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
dotenv.config()
const { JWT_SECRET, JWTEXPIRESIN } = process.env

/**
 *
 * @param {object} user - contains auth information of the user and ID from their corresponding employee tables
 * @returns JSON Web token string
 */

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.ID,
      email: user.EMAIL,
      userRole: user.USER_ROLE,
    },
    JWT_SECRET,
    {
      expiresIn: JWTEXPIRESIN,
    },
  )
}

export const customExpirationToken = (user, expiration) => {
  return jwt.sign(
    {
      id: user.ID,
      email: user.EMAIL,
      userRole: user.USER_ROLE,
    },
    JWT_SECRET,
    {
      expiresIn: expiration,
    },
  )
}
