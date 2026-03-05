import { connDb } from '../../services/db.js'
import { generate } from 'generate-password'
import bcrypt from 'bcryptjs'
const findUserByEmail = async (table, email) => {
  let result = await connDb(`select * from ${table} where email=:email`, [email])
  return result
}

const findAuthId = async (table, id) => {
  let result = await connDb(`select * from ${table} where auth_id=:id`, [id])
  return result
}

const generatePassword = () => {
  let password = generate({
    length: 8,
    numbers: true,
  })
  return bcrypt.hashSync(password, 8)
}

const hashPassword = (password) => {
  return bcrypt.hashSync(password, 8)
}

export { findUserByEmail, generatePassword, findAuthId, hashPassword }
