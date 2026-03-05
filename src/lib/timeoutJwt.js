import _ from 'lodash'
import { connDb } from '../../services/db.js'
import { timeType } from '../constants/constants.js'

const msToTime = (ms) => {
  let seconds = (ms / 1000).toFixed(1)
  let minutes = (ms / (1000 * 60)).toFixed(1)
  let hours = (ms / (1000 * 60 * 60)).toFixed(1)
  let days = (ms / (1000 * 60 * 60 * 24)).toFixed(1)
  if (seconds < 60 || minutes < 60) return parseFloat(seconds) + parseInt(600) + 's' //600 is the logout time
  // else if (minutes < 60)
  //   return parseFloat(minutes) + parseInt(600) + 's' //600 is the logout time this will also a seconds
  else if (hours < 24) return parseFloat(hours + 0.166667) + 'h' //0.166667 is the logout time
  else return days + ' Days'
}

export const getJwtTimeOut = async (user) => {
  const { ID } = user.rows[0]
  try {
    const timeStatus = await connDb(
      `SELECT ID,HEALTHCARE_FACILITY_ID ,HEALTHCARE_GROUP_ID,
      TIME ,TYPE,STATUS FROM STATUS_TIMEOUT st 
      INNER JOIN (SELECT AUTH_ID, HEALTHCARE_FACILITY_ID AS hfID FROM EMPLOYEES) e
      ON e.hfID = st.HEALTHCARE_FACILITY_ID 
      WHERE e.AUTH_ID = :1`,
      [ID],
    )

    if (!_.isEmpty(timeStatus.rows)) {
      const num = timeStatus.rows.map((item) => {
        const finalTime = item.TIME.replace(/\D/g, '')
        const timeType = item.TIME.replace(/[^a-zA-Z ]/g, '')
        switch (timeType) {
          case 'seconds':
            return finalTime * 1000
          case 'mins':
            return finalTime * 60000
          case 'hour':
            return finalTime * 3600000
          default:
            return console.log('finalTime', finalTime * 3600000)
        }
      })

      const sum = num.reduce((partialSum, a) => partialSum + a, 0)
      return msToTime(sum)
    }

    return 1800 + 's' // default jwtexpiration 30minutes
  } catch (err) {
    return 1800 + 's' // default jwtexpiration 30minutes
  }
}
