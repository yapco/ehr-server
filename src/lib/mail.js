import dotenv from 'dotenv'
import nodemailer from 'nodemailer'
import EmailTemplate from 'email-templates'
import path from 'path'
import messages from '../constants/messages.js'
import InternalServerError from '../common/http-errors/InternalServerError.js'

dotenv.config()
const { EMAIL_SERVER, EMAIL_AUTH_USERNAME, EMAIL_AUTH_PASSWORD, SENDER_NAME, EMAIL_PORT } = process.env
const emailTemplateDir = path.resolve('src/resources/templates/emails')

class Mail {
  smtpTransport
  mailServerInfo

  constructor(mailInfo) {
    this.mailServerInfo = mailInfo
    this.initializeMailService(mailInfo)
  }

  initializeMailService(mailInfo) {
    const smtpTransport = nodemailer.createTransport({
      host: mailInfo.mailServer,
      port: mailInfo.mailPort,
      secure: false,
      auth: {
        user: mailInfo.mailAuthUserName,
        pass: mailInfo.mailAuthPassword,
      },
    })
    this.smtpTransport = smtpTransport
  }

  async requestSendMail(mail) {
    if (!mail.from) {
      mail.from = `${this.mailServerInfo.senderName} <${this.mailServerInfo.senderEmail}>`
    }
    const template = new EmailTemplate()
    const results = await template.render(path.join(emailTemplateDir, mail.template, 'index.pug'), mail.data)
    const sendStatus = await this.send({
      from: mail.from,
      to: mail.to,
      subject: mail.subject,
      html: results,
    })
    return sendStatus
  }

  async send(mail) {
    return new Promise((resolve, reject) => {
      this.smtpTransport.sendMail(mail, function (error, info) {
        if (error) {
          // logger.error(error);
          console.log('error', error)
          return reject(new InternalServerError(messages.mail.sendError))
        }
        resolve('Message sent: ' + info.response)
      })
    })
  }
}

export default new Mail({
  mailServer: EMAIL_SERVER,
  mailPort: EMAIL_PORT,
  mailAuthUserName: EMAIL_AUTH_USERNAME,
  mailAuthPassword: EMAIL_AUTH_PASSWORD,
  senderEmail: EMAIL_AUTH_USERNAME,
  senderName: SENDER_NAME,
})
