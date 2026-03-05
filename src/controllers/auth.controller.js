import { connDb } from '../../services/db.js'
import { responseError, responseSuccess } from '../helpers/response.js'

import _ from 'lodash'
import httpStatus from 'http-status'
import messages from '../constants/messages.js'
import constants from '../constants/constants.js'
import { generateToken } from '../lib/passports.js'
import bcrypt from 'bcryptjs'
import { findAuthId, hashPassword } from '../repository/data.repositories.js'
export const login = async (req, res) => {
  const email = req.body.email.trim()
  const password = req.body.password
  const user = await connDb(`SELECT * FROM auth WHERE email=:email`, [email])
  if (!_.isEmpty(user?.rows) && bcrypt.compareSync(password, user.rows[0].PASSWORD)) {
    if (user.rows[0].STATUS != 2) {
      let token = {}
      let obj = { ...user.rows[0] }
      let userRole = user.rows[0].USER_ROLE
      let userTable = ''

      switch (userRole) {
        case 'hospitaladmin':
          userTable = 'hospital_admins'
          break
        default:
          userTable = 'employees'
          break
      }

      if (userRole === 'superadmin') {
        token = generateToken(user.rows[0])
      } else {
        let results = await findAuthId(userTable, user.rows[0].ID)
        let userData = results.rows[0]
        obj.ID = userData.ID
        token = generateToken(obj)
      }

      return responseSuccess(res, {
        token,
        status: constants.loginStatus.success,
      })
    } else {
      return responseError(res, httpStatus.UNAUTHORIZED, messages.auth.notActivated)
    }
  } else {
    return responseError(res, httpStatus.UNAUTHORIZED, messages.auth.userNotExists)
  }
}

export const changePassword = async (req, res) => {
  const password = hashPassword(req.body.password)
  const email = req.body.email.trim()

  let result = await connDb(`UPDATE AUTH SET PASSWORD=:1,STATUS=1 WHERE EMAIL=:2`, [password, email])

  console.log(result, email, req.body.password, password)
  if (result?.rowsAffected) {
    return responseSuccess(res)
  } else {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}
