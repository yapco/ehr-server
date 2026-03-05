import OracleDB from 'oracledb'
import { connDb } from '../../services/db.js'
import constants from '../constants/constants.js'
import messages from '../constants/messages.js'
import mail from '../lib/mail.js'

const findHealthCareId = async (id) => {
  let result = await connDb(`select * from healthcare_facility where HOSPITAL_ADMIN_ID=:id`, [id])
  return result
}

const sendEmailVerificationCodeEmployeeLogin = (email, password, userData) => {
  const mailOptions = {
    to: email,
    subject: messages.mail.subject.inviteUser,
    template: constants.mailTemplate.inviteEmployee,
    data: {
      email: email,
      password: password,
    },
  }
  mail.requestSendMail(mailOptions)
}

const sendForgotPasswordEmployeeCredentials = (email, password) => {
  const mailOptions = {
    to: email,
    subject: messages.mail.subject.forgotPassword,
    template: constants.mailTemplate.forgotPasswordEmployee,
    data: {
      email: email,
      password: password,
    },
  }
  mail.requestSendMail(mailOptions)
}

const getIdOfLastRow = async (id, table_name) => {
  const connection = await OracleDB.getConnection('hrpool')
  try {
    const result = await connection.execute(`select * from ${table_name} where rowid=:id`, [id])
    return result.rows[0].ID
  } catch (err) {
    return null
  } finally {
    connection.close()
  }
}

export {
  findHealthCareId,
  sendEmailVerificationCodeEmployeeLogin,
  getIdOfLastRow,
  sendForgotPasswordEmployeeCredentials,
}
