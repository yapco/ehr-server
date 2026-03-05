import httpStatus from 'http-status'
import moment from 'moment'
import momentWeek from 'moment-weekdaysin'
import _ from 'lodash'
import { connDb } from '../../services/db.js'
import { COMMON, employeeReportsArr, patientDemographicsReports } from '../constants/constants.js'
import messages from '../constants/messages.js'
import { responseError, responseSuccess } from '../helpers/response.js'
import reportingSubCategory from '../constants/reportingSubCategory.js'

function getNumWorkDays(startDate, endDate) {
  let numWorkDays = 0;
  let currentDate = new Date(startDate);
  while (currentDate <= new Date(endDate)) {
    // Skips Sunday and Saturday
    if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
      numWorkDays += 1;
    }
    currentDate = new Date(currentDate.setDate(currentDate.getDate() + 1));
  }
  return numWorkDays;
}

const patientDiagnosis = async (req, res) => {
  const { minAge, healthcare_facility_id, maxAge, fromDate, toDate, gender, diagnosis, location } = req.body
  try {
    const genderQuery = (gender === 'All' || !gender) ? '' : `AND LOWER(p.GENDER) LIKE LOWER('${gender}')`
    const diagnosisQuery = (diagnosis === 'All' || !diagnosis) ? '' : `AND d.DIAGNOSIS = '${diagnosis}'`
    const ageQuery = `AND p.AGE BETWEEN ${minAge} and ${maxAge}`
    const locationQuery = (location === 'All' || !location) ? '' : `AND p.CITY = '${location}'`

    const query = `SELECT d.DIAGNOSIS,p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER
                  FROM DIAGNOSIS d 
                  INNER JOIN VISITS v ON v.ID = d.VISIT_ID 
                  INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
                  WHERE p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
                  AND d.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND 
                  TO_DATE('${toDate}', 'YYYY-MM-DD')
                  ${ageQuery} 
                  ${genderQuery} 
                  ${locationQuery} 
                  ${diagnosisQuery}`

    const queryResult = await connDb(query, [])

    const countDiagnosis = queryResult?.rows.reduce((acc, val) => {
      const dupeDiagnosis = acc.findIndex((arrayItem) => arrayItem.DIAGNOSIS === val.DIAGNOSIS);

      const arr = acc
      if (dupeDiagnosis === -1) {
        arr.push({
          COUNT_DIAGNOSIS: 1,
          DIAGNOSIS: val.DIAGNOSIS,
          AGE: [val.AGE],
          LOCATION: [val.CITY],
          DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`, age: val.AGE, gender: val.GENDER, location: val.CITY }],
        });
      } else {
        arr[dupeDiagnosis].COUNT_DIAGNOSIS += 1;
        arr[dupeDiagnosis].AGE.push(val.AGE)
        arr[dupeDiagnosis].DATA = [...arr[dupeDiagnosis].DATA, {
          patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
          age: val.AGE,
          gender: val.GENDER,
          location: val.CITY }]
      }
      return arr;
    }, []);

    const countLocation = queryResult?.rows.reduce((acc, val) => {
      const dupeLoc = acc.findIndex((arrayItem) => arrayItem.CITY === val.CITY);
      const arr = acc
      if (dupeLoc === -1) {
        arr.push({
          COUNT_LOCATION: 1,
          CITY: val.CITY,
        });
      } else {
        arr[dupeLoc].COUNT_LOCATION += 1;
      }
      return arr;
    }, []);

    if (queryResult?.rows) {
      const data = { data: queryResult?.rows, countDiagnosis, countLocation }
      return responseSuccess(res, { data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

const calculateMinMaxAve = (arr, role) => {
  const finalArr = arr.map((a) => a.mins)
  let max = finalArr[0];
  let min = finalArr[0];
  let sum = 0;
  finalArr.forEach((value) => {
    if (value > max) { max = value; }
    if (value < min) { min = value; }
    sum += value;
  })
  const avg = sum / arr.length;
  return { role, min, max, avg: Math.round(avg) }
}

const efficiency = async (req) => {
  try {
    const { healthcare_facility_id, fromDate, toDate } = req.body

    const STATUS = ['FOR_NURSE_CALL_OUT', 'FOR_DOCTOR_CALL_OUT', 'FOR_NURSE_UPDATE_START', 'FOR_DOCTOR_UPDATE_START']

    const getAssignment = await connDb(`SELECT a.STATUS AS ASSIGNMENT_STATUS, a.DATE_CREATED AS ASSIGNMENT_DATE,e.FIRST_NAME,e.LAST_NAME,er.NAME AS EMPLOYEE_ROLE,a.VISIT_ID
  FROM (SELECT * FROM ASSIGNMENTS a WHERE a.ASSIGNED_TO_ID IS NOT NULL) a
  LEFT JOIN VISITS v ON v.ID = a.VISIT_ID
  LEFT JOIN EMPLOYEES e ON e.ID = a.ASSIGNED_TO_ID
  LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID 
  WHERE e.FIRST_NAME IS NOT NULL
  AND e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
  AND a.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') 
  AND TO_DATE('${toDate}', 'YYYY-MM-DD')`, [])

    const groupByVisit = getAssignment?.rows.reduce((acc, val) => {
      const duplicate = acc.findIndex((arrayItem) => arrayItem.VISIT_ID === val.VISIT_ID);
      const arr = acc
      if (duplicate === -1) {
        arr.push({
          VISIT_ID: val.VISIT_ID,
          DATA: [val],
        });
      } else {
        arr[duplicate].DATA = [...arr[duplicate].DATA, val]
      }
      return arr;
    }, []);

    const removeOtherData = groupByVisit.filter((a) => a.DATA.some((e) => STATUS.includes(e.ASSIGNMENT_STATUS)))

    const nurseResults = removeOtherData.reduce((acc, val) => {
      const arr = acc
      const { DATA, VISIT_ID } = val
      const nurseCallOut = DATA.find((b) => b.ASSIGNMENT_STATUS === 'FOR_NURSE_CALL_OUT')
      const nurseUpdateStart = DATA.find((b) => b.ASSIGNMENT_STATUS === 'FOR_NURSE_UPDATE_START')

      if (nurseCallOut && nurseUpdateStart) {
        const dateFrom = moment(nurseCallOut.ASSIGNMENT_DATE)
        const dateEnd = moment(nurseUpdateStart.ASSIGNMENT_DATE)

        const mins = dateEnd.diff(dateFrom, 'minutes');
        const hours = dateEnd.diff(dateFrom, 'hours');

        arr.push({ VISIT_ID, mins, hours, DATA: [nurseCallOut, nurseUpdateStart] })
      }

      return arr;
    }, []);

    const doctorResults = removeOtherData.reduce((acc, val) => {
      const arr = acc
      const { DATA, VISIT_ID } = val
      const doctorCallOut = DATA.find((b) => b.ASSIGNMENT_STATUS === 'FOR_DOCTOR_CALL_OUT')
      const doctorUpdateStart = DATA.find((b) => b.ASSIGNMENT_STATUS === 'FOR_DOCTOR_UPDATE_START')

      if (doctorCallOut && doctorUpdateStart) {
        const dateFrom = moment(doctorCallOut.ASSIGNMENT_DATE)
        const dateEnd = moment(doctorUpdateStart.ASSIGNMENT_DATE)

        const mins = dateEnd.diff(dateFrom, 'minutes');
        const hours = dateEnd.diff(dateFrom, 'hours');

        arr.push({ VISIT_ID, mins, hours, DATA: [doctorCallOut, doctorUpdateStart] })
      }

      return arr;
    }, []);

    return { nurseResults, doctorResults, otherRes: [{ cal: calculateMinMaxAve(nurseResults, 'nurse') }, { cal: calculateMinMaxAve(doctorResults, 'doctor') }] };
  } catch (e) {
    return { error: e }
  }
}

const patientEncounter = async (req) => {
  const { healthcare_facility_id, fromDate, toDate } = req.body

  try {
    const getEncounterCallOut = await connDb(`SELECT  a.STATUS AS ASSIGNMENT_STATUS, a.DATE_CREATED AS ASSIGNMENT_DATE,e.FIRST_NAME,e.LAST_NAME,
    er.NAME AS EMPLOYEE_ROLE,a.VISIT_ID, p.FIRST_NAME AS PATIENT_FIRST_NAME,p.LAST_NAME AS PATIENT_LAST_NAME
    FROM (SELECT * FROM ASSIGNMENTS a WHERE a.ASSIGNED_TO_ID IS NOT NULL
    AND a.STATUS IN ('FOR_DOCTOR_UPDATE_START','FOR_NURSE_UPDATE_START')) a
    LEFT JOIN VISITS v ON v.ID = a.VISIT_ID
    LEFT JOIN PATIENTS p ON p.ID = v.PATIENT_ID
    LEFT JOIN EMPLOYEES e ON e.ID = a.ASSIGNED_TO_ID
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID 
    WHERE e.FIRST_NAME IS NOT NULL
    AND e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
    AND a.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') 
    AND TO_DATE('${toDate}', 'YYYY-MM-DD')`, [])

    const roles = ['nurse', 'doctor']
    let groupByDateNurse = []
    let groupByDateDoctor = []
    const total = { nurseTotal: 0, doctorTotal: 0 }
    roles.map((x) => {
      const result = getEncounterCallOut?.rows.reduce((acc, val) => {
        const { ASSIGNMENT_DATE, EMPLOYEE_ROLE } = val
        const duplicate = acc.findIndex((arrayItem) => moment(ASSIGNMENT_DATE).isSame(arrayItem.DATE, 'day'));
        const arr = acc
        if (EMPLOYEE_ROLE.toLowerCase() === x) {
          if (duplicate === -1) {
            arr.push({
              DATE: ASSIGNMENT_DATE,
              DATA: [val],
              COUNT: 1,
            });
          } else {
            arr[duplicate].COUNT += 1;
            arr[duplicate].DATA = [...arr[duplicate].DATA, val]
          }
        }
        return arr;
      }, [])

      if (x === 'nurse') {
        groupByDateNurse = result.slice().sort((a, b) => b.DATE - a.DATE)
        groupByDateNurse.map((item) => {
          item.DATA.map((b) => {
            if (b) { total.nurseTotal += 1 }
            return ''
          })
          return ''
        })
      } else {
        groupByDateDoctor = result.slice().sort((a, b) => b.DATE - a.DATE)
        groupByDateDoctor.map((item) => {
          item.DATA.map((b) => {
            if (b) { total.doctorTotal += 1 }
            return ''
          })
          return ''
        })
      }
      return ''
    })
    return { groupByDateNurse, groupByDateDoctor, otherRes: [{ total: total.nurseTotal, role: 'nurse' }, { total: total.doctorTotal, role: 'doctor' }] };
  } catch (e) {
    return { error: e }
  }
}

const timeOff = async (req) => {
  const { healthcare_facility_id, fromDate, toDate } = req.body

  try {
    const response = await connDb(`SELECT e.ID,e.FIRST_NAME,e.LAST_NAME,er.NAME AS EMPLOYEE_ROLE,sn.DATE_CREATED AS DATE_AND_TIME FROM STATUS_NOTIFICATION sn 
    LEFT JOIN EMPLOYEES e ON e.ID = sn.EMPLOYEE_ID 
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = sn.EMPLOYEE_ROLE_ID 
    WHERE sn.STATUS = 'offline'
    AND e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
    AND sn.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') 
    AND TO_DATE('${toDate}', 'YYYY-MM-DD')
    ORDER BY sn.DATE_CREATED DESC`, [])

    const result = response?.rows.reduce((acc, val) => {
      const { ID, FIRST_NAME, LAST_NAME, DATE_AND_TIME, EMPLOYEE_ROLE } = val
      const duplicate = acc.findIndex((arrayItem) => arrayItem.ID === ID);
      const arr = acc
      if (duplicate === -1) {
        arr.push({
          ID,
          FIRST_NAME,
          LAST_NAME,
          LATEST_DATE: DATE_AND_TIME,
          COUNT: 1,
          EMPLOYEE_ROLE,
          DATA: [{ DATE_AND_TIME }],
        });
      } else {
        arr[duplicate].COUNT += 1;
        arr[duplicate].DATA = [...arr[duplicate].DATA, { DATE_AND_TIME }]
      }
      return arr;
    }, [])

    return { otherRes: result }
  } catch (e) {
    return { error: e }
  }
}

const scheduledWorkDays = async (req) => {
  const { healthcare_facility_id } = req.body

  const days = {
    Mon: 'Monday',
    Tue: 'Tuesday',
    Wed: 'Wednesday',
    Thu: 'Thursday',
    Fri: 'Friday',
    Sat: 'Saturday',
    Sun: 'Sunday',
  }

  const sorter = {
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
    sunday: 7,
  }

  try {
    const response = await connDb(`SELECT e.ID,e.FIRST_NAME,e.LAST_NAME,er.NAME AS EMPLOYEE_ROLE, es.TIME_FROM , es.TIME_TO ,es.DAY AS DAY_NAME FROM EMPLOYEE_SCHEDULE es
    LEFT JOIN EMPLOYEES e ON e.ID = es.EMPLOYEE_ID 
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID
    WHERE e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}`, [])

    const tempResult = response?.rows.reduce((acc, val) => {
      const { ID, FIRST_NAME, LAST_NAME, TIME_FROM, TIME_TO, DAY_NAME, EMPLOYEE_ROLE } = val
      const duplicate = acc.findIndex((arrayItem) => arrayItem.DAY_NAME === days[DAY_NAME]);
      const arr = acc
      if (duplicate === -1) {
        arr.push({
          COUNT: 1,
          DAY_NAME: days[DAY_NAME],
          DATA: [{ ID,
            FIRST_NAME,
            LAST_NAME,
            TIME_FROM,
            EMPLOYEE_ROLE,
            TIME_TO,
            DAY_NAME }],
        });
      } else {
        arr[duplicate].COUNT += 1;
        arr[duplicate].DATA = [...arr[duplicate].DATA, { ID,
          FIRST_NAME,
          LAST_NAME,
          TIME_FROM,
          EMPLOYEE_ROLE,
          TIME_TO,
          DAY_NAME }]
      }
      return arr;
    }, [])

    const result = tempResult.sort((a, b) => sorter[a.DAY_NAME.toLowerCase()] - sorter[b.DAY_NAME.toLowerCase()])
    return { otherRes: result }
  } catch (e) {
    return { error: e }
  }
}

const loginReports = async (req) => {
  const { healthcare_facility_id, fromDate, toDate } = req.body

  try {
    const response = await connDb(`SELECT e.ID,e.FIRST_NAME,e.LAST_NAME,er.NAME AS EMPLOYEE_ROLE,sn.DATE_CREATED AS DATE_AND_TIME FROM STATUS_NOTIFICATION sn 
    LEFT JOIN EMPLOYEES e ON e.ID = sn.EMPLOYEE_ID 
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = sn.EMPLOYEE_ROLE_ID 
    WHERE sn.STATUS = 'offline'
    AND e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
    AND sn.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') 
    AND TO_DATE('${toDate}', 'YYYY-MM-DD')
    ORDER BY sn.DATE_CREATED DESC`, [])

    const result = response?.rows.reduce((acc, val) => {
      const { ID, FIRST_NAME, LAST_NAME, DATE_AND_TIME, EMPLOYEE_ROLE } = val
      const duplicate = acc.findIndex((arrayItem) => arrayItem.ID === ID);
      const arr = acc
      if (duplicate === -1) {
        arr.push({
          ID,
          FIRST_NAME,
          LAST_NAME,
          LATEST_DATE: DATE_AND_TIME,
          COUNT: 1,
          EMPLOYEE_ROLE,
          DATA: [{ DATE_AND_TIME }],
        });
      } else {
        arr[duplicate].COUNT += 1;
        arr[duplicate].DATA = [...arr[duplicate].DATA, { DATE_AND_TIME }]
      }
      return arr;
    }, [])
    return { otherRes: result }
  } catch (e) {
    return { error: e }
  }
}

const documentation = async (req) => {
  const { healthcare_facility_id, fromDate, toDate } = req.body

  try {
    const response = await connDb(`SELECT e.ID AS EMPLOYEE_ID,e.FIRST_NAME,e.LAST_NAME,er.NAME AS EMPLOYEE_ROLE,
    th.DATE_CREATED AS SESSION_DATE,th."TYPE",sh.ID AS SESSION_ID, p.FIRST_NAME AS PATIENT_FIRSTNAME, p.LAST_NAME AS PATIENT_LASTNAME
    FROM TRANSACTION_HISTORY th 
    LEFT JOIN SESSION_HISTORY sh ON sh.ID = th.SESSION_HISTORY_ID
    LEFT JOIN VISITS v ON v.ID = sh.VISIT_ID
    LEFT JOIN PATIENTS p ON p.ID = v.PATIENT_ID
    LEFT JOIN EMPLOYEES e ON e.ID = sh.CREATED_BY_ID
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID 
    WHERE e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
    AND th.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD')
    AND TO_DATE('${toDate}', 'YYYY-MM-DD')
    ORDER BY th.DATE_CREATED ASC`, [])

    const tempResult = response?.rows.reduce((acc, val) => {
      const { EMPLOYEE_ID, FIRST_NAME, LAST_NAME, EMPLOYEE_ROLE, SESSION_DATE, TYPE, SESSION_ID, PATIENT_FIRSTNAME, PATIENT_LASTNAME } = val
      const duplicate = acc.findIndex((arrayItem) => arrayItem.SESSION_ID === SESSION_ID);
      const arr = acc
      if (duplicate === -1) {
        arr.push({
          COUNT_START: TYPE === 'Start Session' ? 1 : 0,
          COUNT_END: TYPE === 'End Session' ? 1 : 0,
          SESSION_ID,
          SESSION_DATE,
          END_SESSION: TYPE === 'End Session' ? SESSION_DATE : 'ONGOING',
          DATA: [{ TYPE,
            EMPLOYEE_ID,
            EMPLOYEE_ROLE,
            FIRST_NAME,
            LAST_NAME,
            SESSION_DATE,
            PATIENT_FIRSTNAME,
            PATIENT_LASTNAME }],
        });
      } else {
        arr[duplicate].COUNT_START += TYPE === 'Start Session' ? 1 : 0
        arr[duplicate].COUNT_END += TYPE === 'End Session' ? 1 : 0
        arr[duplicate].END_SESSION = TYPE === 'End Session' ? SESSION_DATE : 'ONGOING'
        arr[duplicate].DATA = [...arr[duplicate].DATA, { TYPE,
          EMPLOYEE_ID,
          EMPLOYEE_ROLE,
          FIRST_NAME,
          LAST_NAME,
          SESSION_DATE,
          PATIENT_FIRSTNAME,
          PATIENT_LASTNAME,
          SESSION_ID }]
      }
      return arr;
    }, [])

    const result = tempResult.map((b) => ({ ...b, DATA: b.DATA.sort((a, b) => a.SESSION_DATE - b.SESSION_DATE) }))

    return { otherRes: result }
  } catch (e) {
    return { error: e }
  }
}

const attendanceSheet = async (req) => {
  const { healthcare_facility_id, fromDate, toDate } = req.body

  const days = {
    Mon: 'Monday',
    Tue: 'Tuesday',
    Wed: 'Wednesday',
    Thu: 'Thursday',
    Fri: 'Friday',
    Sat: 'Saturday',
    Sun: 'Sunday',
  }

  // const numberOfDays = getNumWorkDays(fromDate, toDate)

  try {
    const response = await connDb(`SELECT e.ID AS EMPLOYEE_ID,e.FIRST_NAME,e.LAST_NAME,
    er.NAME AS EMPLOYEE_ROLE, es.TIME_FROM , es.TIME_TO ,es.DAY AS DAY_NAME,es.ID AS SCHEDULE_ID
    FROM EMPLOYEE_SCHEDULE es
    LEFT JOIN EMPLOYEES e ON e.ID = es.EMPLOYEE_ID 
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID
    WHERE e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}`, [])

    // Status that user goes to online or offline
    const responseStatus = await connDb(`SELECT sn.* FROM STATUS_NOTIFICATION sn
    LEFT JOIN EMPLOYEES e ON e.ID = sn.EMPLOYEE_ID 
    WHERE e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
    AND sn.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD')
    AND TO_DATE('${toDate}', 'YYYY-MM-DD')`, [])

    const result = response?.rows.reduce((acc, val) => {
      const { EMPLOYEE_ID, FIRST_NAME, LAST_NAME, EMPLOYEE_ROLE, DAY_NAME, TIME_FROM, TIME_TO, SCHEDULE_ID } = val
      const duplicate = acc.findIndex((arrayItem) => arrayItem.EMPLOYEE_ID === EMPLOYEE_ID);
      const arr = acc
      const count = { attended: 0, absence: 0 }

      if (duplicate === -1) {
        const arrStatus = responseStatus?.rows.filter((a) => a.EMPLOYEE_ID === EMPLOYEE_ID && a.STATUS === 'online')
        const arrStatusFilter = arrStatus.filter((v, i, a) => a.findIndex((v2) => ['DATE_CREATED'].every((k) => moment(v2[k]).format('ll') === moment(v[k]).format('ll'))) === i)
        const scheduleDates = momentWeek(fromDate).weekdaysInBetween(toDate, days[DAY_NAME]) // Date that user should present
        // console.log('arrStatusFilter', arrStatusFilter)
        scheduleDates.map((c) => {
          const numberOf = arrStatusFilter.filter((b) => moment(c).format('LL') === moment(b.DATE_CREATED).format('LL')).length
          if (numberOf === 0) {
            count.absence += 1
          }
          return ''
        })

        arr.push({
          TOTAL_ATTENDANCE_NO: scheduleDates.length,
          TOTAL_ABSENCES_NO: count.absence,
          EMPLOYEE_ID,
          FIRST_NAME,
          LAST_NAME,
          EMPLOYEE_ROLE,
          DATA: arrStatusFilter,
          // DATA: [{ DAY_NAME, TIME_FROM, TIME_TO, SCHEDULE_ID }],

        });
      } else {
        const arrStatus = responseStatus?.rows.filter((a) => a.EMPLOYEE_ID === EMPLOYEE_ID && a.STATUS === 'online')
        const arrStatusFilter = arrStatus.filter((v, i, a) => a.findIndex((v2) => ['DATE_CREATED'].every((k) => moment(v2[k]).format('ll') === moment(v[k]).format('ll'))) === i)
        const scheduleDates = momentWeek(fromDate).weekdaysInBetween(toDate, days[DAY_NAME]) // Date that user should present

        scheduleDates.map((c) => {
          const numberOf = arrStatusFilter.filter((b) => moment(c).format('LL') === moment(b.DATE_CREATED).format('LL')).length
          if (numberOf === 0) {
            count.absence += 1
          }
          return ''
        })

        arr[duplicate].TOTAL_ATTENDANCE_NO += scheduleDates.length
        arr[duplicate].TOTAL_ABSENCES_NO += count.absence;
        // arr[duplicate].DATA = [...arr[duplicate].DATA, { DAY_NAME, TIME_FROM, TIME_TO, SCHEDULE_ID }]
      }
      return arr;
    }, [])
    // console.log(result.filter((a) => a.FIRST_NAME === 'Lubna')[0].DATA)
    return { otherRes: result }
  } catch (e) {
    return { error: e }
  }
}

const patientDemographicReports = async (req, res) => {
  const { minAge, healthcare_facility_id, maxAge, fromDate, toDate, gender, report, location } = req.body
  try {
    const { table, column, labType, assignment_status } = patientDemographicsReports.find((a) => a.value === report)
    const genderQuery = (gender === 'All' || !gender) ? '' : `AND LOWER(p.GENDER) LIKE LOWER('${gender}')`
    const ageQuery = `AND p.AGE BETWEEN ${minAge} and ${maxAge}`
    const locationQuery = (location === 'All' || !location) ? '' : `AND p.CITY = '${location}'`
    const customColumn = `d.${column}`

    // const dateQuery = table === 'ADMISSION'
    //   ? `AND d.DATE_ADMITTED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND
    // TO_DATE('${toDate}', 'YYYY-MM-DD')`
    //   : `AND d.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND
    // TO_DATE('${toDate}', 'YYYY-MM-DD')`
    let dateQuery = ''
    let laboratories = ''
    const assignment = assignment_status === 'discharge' ? 'AND d.STATUS =\'DISCHARGED\'' : ''

    switch (labType) {
      case 1:
        laboratories = 'AND d.CATEGORY = \'Laboratory\''
        break;
      case 2:
        laboratories = 'AND d.CATEGORY = \'Radiology\''
        break;
      default:
        console.log('')
        break;
    }

    switch (table) {
      case 'ADMISSION':
        dateQuery = `AND d.DATE_ADMITTED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND 
                     TO_DATE('${toDate}', 'YYYY-MM-DD')`
        break;
      case 'Readmission':
        dateQuery = `AND d.DATE_ADMITTED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND 
                     TO_DATE('${toDate}', 'YYYY-MM-DD')`
        break;
      default:
        dateQuery = `AND d.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND
                     TO_DATE('${toDate}', 'YYYY-MM-DD')`
        break;
    }

    let query = ''
    switch (table) {
      case 'HEALTH_CONDITION':
        query = `SELECT d.HEALTH_CONDITION, p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER,d.DATE_CREATED FROM VISITS d 
            INNER JOIN PATIENTS p ON p.ID = d.PATIENT_ID 
            WHERE d.HEALTH_CONDITION IS NOT NULL 
            AND p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
            ${dateQuery}
            ${ageQuery} 
            ${genderQuery} 
            ${locationQuery}`
        break
      case 'MORTALITY':
        query = `SELECT DISTINCT p.TIME_OF_DEATH AS NAME ,p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER,p.CAUSE_OF_DEATH
      FROM ASSIGNMENTS d 
      INNER JOIN VISITS v ON v.ID = d.VISIT_ID 
      INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
      WHERE p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
      AND p.TIME_OF_DEATH IS NOT NULL
      ${dateQuery}
      ${ageQuery} 
      ${genderQuery} 
      ${locationQuery}`
        break
      case 'MEDICAL_PROCEDURE':
        query = `SELECT d.PROCEDURE AS NAME,d.DATE_CREATED,p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER FROM MEDICAL_PROCEDURE d
        LEFT JOIN VISITS v ON v.ID = d.VISIT_ID 
        LEFT JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
        LEFT JOIN BILLABLE_ITEMS bi ON bi.ID = d.BILLABLE_ITEM_ID
        LEFT JOIN DEPARTMENT_ITEM di ON di.ID = bi.DEPARTMENT_ITEM_ID 
        LEFT JOIN DEPARTMENTS dept ON dept.ID = di.DEPARTMENT_ID 
        WHERE p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
        AND dept.NAME NOT IN ('Pathology','Pathology 22','Mortuary','Autopsy')
        ${dateQuery}
        ${ageQuery} 
        ${genderQuery} 
        ${locationQuery}`
        break
      case 'LAB_RESULT':
        query = `SELECT d.COMMENTS AS NAME ,p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER,d.CATEGORY  FROM LABORATORIES d
          INNER JOIN VISITS v ON v.ID = d.VISIT_ID 
          INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
          WHERE p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
          AND d.COMMENTS IS NOT NULL
          ${dateQuery}
          ${ageQuery} 
          ${genderQuery} 
          ${locationQuery}`
        break
      case 'VITALS':
        query = `SELECT WEIGHT,HEIGHT,BMI,BLOOD_PRESSURE,HEART_RATE,TEMPERATURE,
            p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER,d.DATE_CREATED FROM VISITS d
            INNER JOIN PATIENTS p ON p.ID = d.PATIENT_ID 
            WHERE p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
            ${dateQuery}
            ${ageQuery} 
            ${genderQuery} 
            ${locationQuery}`
        break
      case 'Readmission':
        query = `SELECT d.DATE_ADMITTED AS NAME ,p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER  FROM ADMISSION d
              INNER JOIN VISITS v ON v.ID = d.VISIT_ID 
              INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
              ${dateQuery}
              ${ageQuery} 
              ${genderQuery} 
              ${locationQuery}`
        break
      default:
        query = `SELECT ${customColumn} AS NAME ,p.CITY,p.ID,p.FIRST_NAME,p.LAST_NAME,p.AGE,p.GENDER
                  FROM ${table} d 
                  INNER JOIN VISITS v ON v.ID = d.VISIT_ID 
                  INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
                  WHERE p.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
                  ${dateQuery}
                  ${laboratories}
                  ${assignment}
                  ${ageQuery} 
                  ${genderQuery} 
                  ${locationQuery}`
    }

    const queryResult = await connDb(query, [])
    let countResults = []
    // const countResults = table === 'VITALS' ? queryResult?.rows.reduce((acc, val) => {
    //   const arr = acc
    //   const tempVal = val
    //   const KEYS = ['WEIGHT', 'HEIGHT', 'BMI', 'BLOOD_PRESSURE', 'HEART_RATE', 'TEMPERATURE']

    //   _.each(tempVal, (value, key) => {
    //     const duplicate = acc.findIndex((items) => items.type === key);

    //     if (KEYS.includes(key) && value !== null) {
    //       if (duplicate === -1) {
    //         arr.push({
    //           COUNT: 1,
    //           type: key,
    //           AGE: [val.AGE],
    //           LOCATION: [val.CITY],
    //           DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
    //             age: val.AGE,
    //             gender: val.GENDER,
    //             location: val.CITY,
    //             // [key]: val[key],
    //             vital_value: val[key],
    //             DATE_TIME: moment(val.DATE_CREATED).format('LLL'),
    //           }],
    //         });
    //       } else {
    //         // Add another city if not exist in duplicate index
    //         if (arr[duplicate].LOCATION.indexOf(val.CITY) === -1) {
    //           arr[duplicate].LOCATION.push(val.CITY)
    //         }
    //         arr[duplicate].COUNT += 1;
    //         arr[duplicate].AGE.push(val.AGE)
    //         arr[duplicate].DATA = [...arr[duplicate].DATA, {
    //           patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
    //           age: val.AGE,
    //           gender: val.GENDER,
    //           location: val.CITY,
    //           // [key]: val[key],
    //           vital_value: val[key],
    //           DATE_TIME: moment(val.DATE_CREATED).format('LLL'),
    //         }]
    //       }
    //     }
    //   });
    //   return arr;
    // }, [])
    //   : table === 'HEALTH_CONDITION'
    //     ? queryResult?.rows.reduce((acc, val) => {
    //     /* If the name is date we will convert it to November 1, 2022 format
    //     so we can check if its exist */
    //       const NAME = moment(val.NAME, 'YYYY-MM-DDThh:mm:ssZ', true).isValid() ? moment(val.NAME).format('LLL') : val.NAME
    //       const duplicate = moment(val.NAME, 'YYYY-MM-DDThh:mm:ssZ', true).isValid()
    //         ? acc.findIndex((arrayItem) => (moment(arrayItem.NAME, 'MMM-D-YYYY').format('LL') === moment(val.NAME).format('LL')))
    //         : acc.findIndex((arrayItem) => (arrayItem.NAME === val.NAME));

    //       const arr = acc
    //       if (duplicate === -1) {
    //         arr.push({
    //           COUNT: 1,
    //           NAME,
    //           AGE: [val.AGE],
    //           LOCATION: [val.CITY],
    //           DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
    //             age: val.AGE,
    //             gender: val.GENDER,
    //             location: val.CITY,
    //             CAUSE_OF_DEATH: val?.CAUSE_OF_DEATH, // only use in mortality
    //             DATE_TIME: NAME, // use for all name with date
    //           }],
    //         });
    //       } else {
    //         arr[duplicate].COUNT += 1;
    //         arr[duplicate].AGE.push(val.AGE)
    //         arr[duplicate].DATA = [...arr[duplicate].DATA, {
    //           patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
    //           age: val.AGE,
    //           gender: val.GENDER,
    //           location: val.CITY,
    //           CAUSE_OF_DEATH: val?.CAUSE_OF_DEATH, // only use in mortality
    //           DATE_TIME: NAME, // use for all name with date
    //         }]
    //       }
    //       return arr;
    //     }, [])
    //     : queryResult?.rows.reduce((acc, val) => {
    //       /* If the name is date we will convert it to November 1, 2022 format
    //   so we can check if its exist */
    //       const NAME = moment(val.NAME, 'YYYY-MM-DDThh:mm:ssZ', true).isValid() ? moment(val.NAME).format('LLL') : val.NAME
    //       const duplicate = moment(val.NAME, 'YYYY-MM-DDThh:mm:ssZ', true).isValid()
    //         ? acc.findIndex((arrayItem) => (moment(arrayItem.NAME, 'MMM-D-YYYY').format('LL') === moment(val.NAME).format('LL')))
    //         : acc.findIndex((arrayItem) => (arrayItem.NAME === val.NAME));

    //       const arr = acc
    //       if (duplicate === -1) {
    //         arr.push({
    //           COUNT: 1,
    //           NAME,
    //           AGE: [val.AGE],
    //           LOCATION: [val.CITY],
    //           DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
    //             age: val.AGE,
    //             gender: val.GENDER,
    //             location: val.CITY,
    //             CAUSE_OF_DEATH: val?.CAUSE_OF_DEATH, // only use in mortality
    //             DATE_TIME: NAME, // use for all name with date
    //           }],
    //         });
    //       } else {
    //         arr[duplicate].COUNT += 1;
    //         arr[duplicate].AGE.push(val.AGE)
    //         arr[duplicate].DATA = [...arr[duplicate].DATA, {
    //           patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
    //           age: val.AGE,
    //           gender: val.GENDER,
    //           location: val.CITY,
    //           CAUSE_OF_DEATH: val?.CAUSE_OF_DEATH, // only use in mortality
    //           DATE_TIME: NAME, // use for all name with date
    //         }]
    //       }
    //       return arr;
    //     }, []);

    switch (table) {
      case 'VITALS':
        countResults = queryResult?.rows.reduce((acc, val) => {
          const arr = acc
          const tempVal = val
          const KEYS = ['WEIGHT', 'HEIGHT', 'BMI', 'BLOOD_PRESSURE', 'HEART_RATE', 'TEMPERATURE']

          _.each(tempVal, (value, key) => {
            const duplicate = acc.findIndex((items) => items.type === key);

            if (KEYS.includes(key) && value !== null) {
              if (duplicate === -1) {
                arr.push({
                  COUNT: 1,
                  type: key,
                  AGE: [val.AGE],
                  LOCATION: [val.CITY],
                  DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
                    age: val.AGE,
                    gender: val.GENDER,
                    location: val.CITY,
                    // [key]: val[key],
                    vital_value: val[key],
                    DATE_TIME: moment(val.DATE_CREATED).format('LLL'),
                  }],
                });
              } else {
                // Add another city if not exist in duplicate index
                if (arr[duplicate].LOCATION.indexOf(val.CITY) === -1) {
                  arr[duplicate].LOCATION.push(val.CITY)
                }
                arr[duplicate].COUNT += 1;
                arr[duplicate].AGE.push(val.AGE)
                arr[duplicate].DATA = [...arr[duplicate].DATA, {
                  patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
                  age: val.AGE,
                  gender: val.GENDER,
                  location: val.CITY,
                  // [key]: val[key],
                  vital_value: val[key],
                  DATE_TIME: moment(val.DATE_CREATED).format('LLL'),
                }]
              }
            }
          });
          return arr;
        }, [])
        break
      case 'HEALTH_CONDITION':
        countResults = queryResult?.rows.reduce((acc, val) => {
          const arr = acc
          const jsonObj = JSON.parse(val.HEALTH_CONDITION)
          const duplicate = acc.findIndex((items) => items.NAME === `${val.FIRST_NAME} ${val.LAST_NAME}`);

          if (jsonObj) {
            _.mapKeys(jsonObj, (v, k) => {
              if (duplicate === -1) {
                arr.push({
                  NAME: `${val.FIRST_NAME} ${val.LAST_NAME}`,
                  COUNT: 1,
                  AGE: [val.AGE],
                  LOCATION: [val.CITY],
                  DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
                    age: val.AGE,
                    gender: val.GENDER,
                    location: val.CITY,
                    DATE_TIME: v,
                    value: k,
                  }],
                });
              } else {
                if (arr[duplicate].LOCATION.indexOf(val.CITY) === -1) {
                  arr[duplicate].LOCATION.push(val.CITY)
                }
                arr[duplicate].COUNT += 1;
                arr[duplicate].AGE.push(val.AGE)
                arr[duplicate].DATA = [...arr[duplicate].DATA, {
                  patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
                  age: val.AGE,
                  gender: val.GENDER,
                  location: val.CITY,
                  DATE_TIME: v,
                  value: k,
                }]
              }
            })
          }

          return arr;
        }, []);
        break
      default:
        countResults = queryResult?.rows.reduce((acc, val) => {
        /* If the name is date we will convert it to November 1, 2022 format
    so we can check if its exist */
          const NAME = moment(val.NAME, 'YYYY-MM-DDThh:mm:ssZ', true).isValid() ? moment(val.NAME).format('LLL') : val.NAME
          const duplicate = moment(val.NAME, 'YYYY-MM-DDThh:mm:ssZ', true).isValid()
            ? acc.findIndex((arrayItem) => (moment(arrayItem.NAME, 'MMM-D-YYYY').format('LL') === moment(val.NAME).format('LL')))
            : acc.findIndex((arrayItem) => (arrayItem.NAME === val.NAME));

          const arr = acc
          if (duplicate === -1) {
            arr.push({
              COUNT: 1,
              NAME,
              AGE: [val.AGE],
              LOCATION: [val.CITY],
              DATA: [{ patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
                age: val.AGE,
                gender: val.GENDER,
                location: val.CITY,
                CAUSE_OF_DEATH: val?.CAUSE_OF_DEATH, // only use in mortality
                DATE_TIME: NAME, // use for all name with date
              }],
            });
          } else {
            arr[duplicate].COUNT += 1;
            arr[duplicate].AGE.push(val.AGE)
            arr[duplicate].DATA = [...arr[duplicate].DATA, {
              patient: `${val.FIRST_NAME} ${val.LAST_NAME}`,
              age: val.AGE,
              gender: val.GENDER,
              location: val.CITY,
              CAUSE_OF_DEATH: val?.CAUSE_OF_DEATH, // only use in mortality
              DATE_TIME: NAME, // use for all name with date
            }]
          }
          return arr;
        }, []);
    }

    const countLocation = queryResult?.rows.reduce((acc, val) => {
      const dupeLoc = acc.findIndex((arrayItem) => arrayItem.CITY === val.CITY);
      const arr = acc
      if (dupeLoc === -1) {
        arr.push({
          COUNT_LOCATION: 1,
          CITY: val.CITY,
        });
      } else {
        arr[dupeLoc].COUNT_LOCATION += 1;
      }
      return arr;
    }, []);

    if (queryResult?.rows) {
      const data = { data: queryResult?.rows, countResults, countLocation }
      return responseSuccess(res, { data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

const employeeReports = async (req, res) => {
  const { report } = req.body
  console.log('report', report)
  const { value } = employeeReportsArr.find((a) => a.value === report)

  let results = []

  switch (value) {
    case 1:
      results = await efficiency(req, res)
      break
    case 2:
      results = await patientEncounter(req)
      break
    case 3:
      results = await timeOff(req)
      break
    case 4:
      results = await scheduledWorkDays(req)
      break
    case 5:
      results = await loginReports(req)
      break
    case 6:
      results = await attendanceSheet(req)
      break
    default:
      results = await documentation(req)
      break
  }

  if (results.error) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
  const data = { data: results }
  return responseSuccess(res, { data, status: COMMON.SUCCESS })
}

const patientAllergies = async (req, res) => {
  const { minAge, maxAge, fromDate, toDate, gender, page, rows, sortColumn, sortOrder } = req.body

  try {
    const query = `SELECT DISTINCT pa.ALLERGY_AGENT, COUNT(CASE WHEN UPPER(p.GENDER) = 'MALE' THEN 1 END) AS Male,
                    COUNT(CASE WHEN UPPER(p.GENDER) = 'FEMALE' THEN 1 END) AS Female,
                    COUNT(1) AS ActiveCases 
                  FROM PATIENT_ALLERGIES pa 
                  INNER JOIN VISITS v ON v.ID = pa.VISIT_ID 
                  INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID
                  WHERE pa.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND
                        TO_DATE('${toDate}', 'YYYY-MM-DD')
                      AND p.AGE BETWEEN ${minAge} and ${maxAge}
                      AND (UPPER(p.GENDER) = UPPER('${gender}') OR UPPER('${gender}') = 'ALL')
                  GROUP BY pa.ALLERGY_AGENT
                  ORDER BY ${sortColumn ?? 'ALLERGY_AGENT'} ${sortOrder ?? 'ASC'}`

    const result = await connDb(query, [])

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows.slice((page - 1) * rows, page * rows)
      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

const patientMedications = async (req, res) => {
  const { minAge, maxAge, fromDate, toDate, gender, page, rows, sortColumn, sortOrder } = req.body

  try {
    const query = `SELECT DISTINCT CONCAT(CONCAT(p.FIRST_NAME, ' '), p.LAST_NAME) AS Patient,
                    MEDICINE_NAME, p2.AMOUNT, m.DATE_CREATED
                  FROM MEDICATIONS m
                  INNER JOIN VISITS v ON v.ID = m.VISIT_ID
                  INNER JOIN PATIENTS p ON p.ID = v.PATIENT_ID
                  LEFT JOIN PAYMENTS p2 ON p2.VISIT_ID = v.ID
                  WHERE m.DATE_CREATED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD') AND
                        TO_DATE('${toDate}', 'YYYY-MM-DD')
                      AND p.AGE BETWEEN ${minAge} and ${maxAge}
                      AND (UPPER(p.GENDER) = UPPER('${gender}') OR UPPER('${gender}') = 'ALL')
                  ORDER BY ${sortColumn ?? 'MEDICINE_NAME'} ${sortOrder ?? 'ASC'}`

    const result = await connDb(query, [])

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows.slice((page - 1) * rows, page * rows)
      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

// const patientAdmissions = async (req, res) => {
//   const { minAge, maxAge, fromDate, toDate, gender, page, rows, sortColumn, sortOrder } = req.body

//   try {
//     const query = `SELECT CONCAT(CONCAT(p.FIRST_NAME, ' '), p.LAST_NAME) AS Patient,
//                     r.ROOM_NUMBER, r.ROOM_NAME, a.NOTES, to_char(a.DATE_ADMITTED, 'MM/DD/YYYY') AS DATE_ADMITTED,
//                     a.STATUS
//                   FROM ADMISSION a
//                   INNER JOIN PATIENTS p ON p.ID = a.PATIENT_ID
//                   LEFT JOIN ROOMS r ON r.ID = a.ROOM_ADMITTED_ID
//                   LEFT JOIN ROOM_TYPES rt ON rt.ID = a.PREFERRED_ROOM_TYPE_ID
//                   WHERE UPPER(a.STATUS) = 'ADMITTED'
//                     AND a.DATE_ADMITTED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD')
//                       AND TO_DATE('${toDate}', 'YYYY-MM-DD')
//                     AND COALESCE(p.AGE, 0) BETWEEN ${minAge} AND ${maxAge}
//                     AND (UPPER(p.GENDER) = UPPER('${gender}') OR UPPER('${gender}') = 'ALL')
//                   ORDER BY ${sortColumn ?? 'Patient'} ${sortOrder ?? 'ASC'}`

//     const result = await connDb(query, [])

//     if (result?.rows) {
//       const count = result?.rows.length
//       const data = result.rows.slice((page - 1) * rows, page * rows)
//       return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
//     }
//     return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
//   } catch (err) {
//     return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
//   }
// }

const patientDischarged = async (req, res) => {
  const { minAge, maxAge, fromDate, toDate, gender, page, rows, sortColumn, sortOrder } = req.body

  try {
    const query = `SELECT CONCAT(CONCAT(p.FIRST_NAME, ' '), p.LAST_NAME) AS Patient,
                    r.ROOM_NUMBER, r.ROOM_NAME, a.NOTES, to_char(a.DATE_DISCHARGED, 'MM/DD/YYYY') AS DATE_DISCHARGED,
                    a.STATUS 
                  FROM ADMISSION a 
                  INNER JOIN PATIENTS p ON p.ID = a.PATIENT_ID
                  LEFT JOIN ROOMS r ON r.ID = a.ROOM_ADMITTED_ID 
                  LEFT JOIN ROOM_TYPES rt ON rt.ID = a.PREFERRED_ROOM_TYPE_ID 
                  WHERE UPPER(a.STATUS) = 'DISCHARGED'
                    AND a.DATE_DISCHARGED BETWEEN TO_DATE('${fromDate}', 'YYYY-MM-DD')
                      AND TO_DATE('${toDate}', 'YYYY-MM-DD')
                    AND COALESCE(p.AGE, 0) BETWEEN ${minAge} AND ${maxAge}
                    AND (UPPER(p.GENDER) = UPPER('${gender}') OR UPPER('${gender}') = 'ALL')
                  ORDER BY ${sortColumn ?? 'Patient'} ${sortOrder ?? 'ASC'}`

    console.log(query)

    const result = await connDb(query, [])

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows.slice((page - 1) * rows, page * rows)
      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

const admissionBill = async (req, res) => {
  const { ADMISSION_BILL, MORTUARY_ADMISSION_BILL } = reportingSubCategory
  const { fromDate, toDate, healthcare_facility_id, subCategoryId } = req.body

  console.log({ reqBody: req.body })

  // eslint-disable-next-line no-nested-ternary
  const whereClose = subCategoryId === ADMISSION_BILL ? "AND d.NAME != 'Mortuary'" : subCategoryId === MORTUARY_ADMISSION_BILL ? "AND d.NAME = 'Mortuary'" : ''

  try {
    const result = await connDb(
      `SELECT TRUNC(bi.DATE_PAID) AS DATE_PAID, bi.PAID_AMOUNT, p.FIRST_NAME, p.LAST_NAME, di.DESCRIPTION  from BILLABLE_ITEMS bi
      INNER JOIN PATIENTS p ON bi.ASSIGNED_TO_ID = p.ID
        INNER JOIN DEPARTMENT_ITEM di ON bi.department_item_id = di.ID
        INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID
        INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID
                                        WHERE  bi.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID
                                         AND dc.NAME = 'Room Admission'
                                         AND bi.DATE_PAID IS NOT NULL 
                                         AND  bi.IS_PAID = 1 
                                         ${whereClose}
        AND TRUNC(bi.DATE_PAID) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
        AND TRUNC(bi.DATE_PAID) <= TO_DATE('${toDate}', 'YYYY-MM-DD') ORDER BY bi.DATE_PAID DESC`,
      [healthcare_facility_id],
    )

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows
      // let data = result.rows.slice((page - 1) * rows, page * rows)
      console.log('DATA', { data })

      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log({ err })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

// const procedureBill = async (req, res) => {
//   const { fromDate, toDate, healthcare_facility_id } = req.body

//   console.log({ reqBody: req.body })

//   try {
//     const result = await connDb(
//       `SELECT TRUNC(bi.DATE_PAID) AS DATE_PAID, bi.PAID_AMOUNT, p.FIRST_NAME, p.LAST_NAME, d.NAME AS DEPARTMENT_NAME,
//       e.FIRST_NAME PHYSICIAN_FIRST_NAME, e.LAST_NAME AS PHYSICIAN_LAST_NAME
//       from BILLABLE_ITEMS bi
//             INNER JOIN PATIENTS p ON bi.ASSIGNED_TO_ID = p.ID
//             INNER JOIN EMPLOYEES e ON bi.CREATED_BY_ID = e.ID
//               INNER JOIN DEPARTMENT_ITEM di ON bi.department_item_id = di.ID
//               INNER JOIN DEPARTMENT_ITEM_TYPES dit ON di.DEPARTMENT_ITEM_TYPES_ID = dit.ID
//               INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID
//               INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID
//                                               WHERE  bi.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID
//                                                 AND (dc.NAME = 'Procedures'  OR dit.NAME = 'Medical Procedure Examination')
//                                                AND bi.DATE_PAID IS NOT NULL
//                                                AND  bi.IS_PAID = 1
//               AND TRUNC(bi.DATE_PAID) >= TO_DATE('${fromDate}', 'YYYY-MM-DD')
//               AND TRUNC(bi.DATE_PAID) < TO_DATE('${toDate}', 'YYYY-MM-DD') ORDER BY bi.DATE_PAID DESC`,
//       [healthcare_facility_id],
//     )

//     if (result?.rows) {
//       const count = result?.rows.length
//       const data = result.rows
//       // console.log({ data })

//       return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
//     }
//     return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
//   } catch (err) {
//     console.log({ err })
//     return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
//   }
// }

const visitsBill = async (req, res) => {
  const { fromDate, toDate, healthcare_facility_id } = req.body

  // console.log({ reqBody: req.body })

  try {
    const result = await connDb(
      `SELECT TRUNC(ass3.date_created) AS DATE_CLOSED,  bi.PAID_AMOUNT, p.FIRST_NAME, p.LAST_NAME
      ,v.ID AS VISIT_ID, v.STATUS, v.PVT FROM VISITS v 
      INNER JOIN PATIENTS p ON v.PATIENT_ID = p.ID 
      INNER JOIN (select *
      from assignments ass1
      where date_created = (select max(date_created) as max_date 
             from assignments ass2
             where ass1.visit_id = ass2.visit_id 
            group by visit_id)) ass3 ON v.ID = ass3.VISIT_ID
            LEFT JOIN BILLABLE_ITEMS bi ON v.ID = bi.VISIT_ID
             WHERE p.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID 
              AND v.STATUS = 'CLOSE'
              AND TRUNC(ass3.date_created) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
              AND TRUNC(ass3.date_created) <= TO_DATE('${toDate}', 'YYYY-MM-DD') ORDER BY ass3.date_created DESC`,
      [healthcare_facility_id],
    )

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows
      console.log({ data })

      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log({ err })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}
const patientBillStatus = async (req, res) => {
  const { fromDate, toDate, healthcare_facility_id, bill_status } = req.body

  console.log({ bill_status })
  // console.log({ reqBody: req.body })

  const query = bill_status === 0
    ? `SELECT TRUNC(bi.DATE_ASSIGNED) AS BILL_DATE, di.LOCAL_PRICE AS AMOUNT, di.FOREIGN_PRICE, p.FIRST_NAME, p.LAST_NAME, d.NAME AS DEPARTMENT_NAME, dc.NAME AS 
        CATEGORY_NAME
        from BILLABLE_ITEMS bi
        INNER JOIN PATIENTS p ON bi.ASSIGNED_TO_ID = p.ID
        INNER JOIN DEPARTMENT_ITEM di ON bi.department_item_id = di.ID
        INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID 
        INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID
        WHERE  bi.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID
        AND  bi.IS_PAID = 0
        AND TRUNC(bi.DATE_ASSIGNED) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
        AND TRUNC(bi.DATE_ASSIGNED) <= TO_DATE('${toDate}', 'YYYY-MM-DD') ORDER BY bi.DATE_ASSIGNED DESC`
    : `SELECT TRUNC(bi.DATE_PAID) AS BILL_DATE, bi.PAID_AMOUNT AS AMOUNT, p.FIRST_NAME, p.LAST_NAME, d.NAME AS DEPARTMENT_NAME, dc.NAME AS 
        CATEGORY_NAME, bi.TOTAL_DISCOUNT_PERCENTAGE
        from BILLABLE_ITEMS bi
        INNER JOIN PATIENTS p ON bi.ASSIGNED_TO_ID = p.ID
        INNER JOIN DEPARTMENT_ITEM di ON bi.department_item_id = di.ID
        INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID 
        INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID
        WHERE  bi.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID
        AND bi.DATE_PAID IS NOT NULL 
        AND  bi.IS_PAID = 1
        AND TRUNC(bi.DATE_PAID) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
        AND TRUNC(bi.DATE_PAID) <= TO_DATE('${toDate}', 'YYYY-MM-DD') ORDER BY bi.DATE_PAID DESC`
  try {
    const result = await connDb(
      query,
      [healthcare_facility_id],
    )

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows
      console.log({ data })

      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log({ err })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}
const menuBill = async (req, res) => {
  const { fromDate, toDate, healthcare_facility_id, menu_category } = req.body

  console.log({ menu_category })

  // const condition = menu_category === 'Procedures' ? `(dc.NAME = '${menu_category}')` : `(dc.NAME = '${menu_category}')`

  // console.log({ reqBody: req.body })
  try {
    const result = await connDb(
      `SELECT TRUNC(bi.DATE_PAID) AS DATE_PAID, bi.PAID_AMOUNT, p.FIRST_NAME, p.LAST_NAME, d.NAME AS DEPARTMENT_NAME,
    e.FIRST_NAME PHYSICIAN_FIRST_NAME, e.LAST_NAME AS PHYSICIAN_LAST_NAME
    from BILLABLE_ITEMS bi
          INNER JOIN PATIENTS p ON bi.ASSIGNED_TO_ID = p.ID
          INNER JOIN EMPLOYEES e ON bi.CREATED_BY_ID = e.ID
            INNER JOIN DEPARTMENT_ITEM di ON bi.department_item_id = di.ID
            INNER JOIN DEPARTMENT_ITEM_TYPES dit ON di.DEPARTMENT_ITEM_TYPES_ID = dit.ID
            INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID 
            INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID
                                            WHERE  bi.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID
                                            AND dc.NAME = '${menu_category}'
                                            AND bi.DATE_PAID IS NOT NULL 
                                            AND  bi.IS_PAID = 1 
            AND TRUNC(bi.DATE_PAID) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
            AND TRUNC(bi.DATE_PAID) <= TO_DATE('${toDate}', 'YYYY-MM-DD') ORDER BY bi.DATE_PAID DESC`,
      [healthcare_facility_id],
    )

    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows
      // console.log({ data })

      return responseSuccess(res, { data, count, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log({ err })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

const physicianReport = async (req, res) => {
  const { minAge, healthcare_facility_id, maxAge, fromDate, toDate, gender, diagnosis, location, report, physicianReport } = req.body
  try {
    const genderQuery = (gender === 'All' || !gender) ? '' : `AND LOWER(e2.GENDER) LIKE LOWER('${gender}')`

    // const diagnosisQuery = (diagnosis === 'All' || !diagnosis) ? '' : `AND d.DIAGNOSIS = '${diagnosis}'`
    const ageQuery = `AND e2.AGE BETWEEN ${minAge} and ${maxAge}`
    // const locationQuery = (location === 'All' || !location) ? '' : `AND p.CITY = '${location}'`

    const query = physicianReport === 'prescription'
      ? `SELECT CONCAT(CONCAT( e.MEDICINE, ' '), e.DOSAGE) AS REPORT_FIELD, TRUNC(e.DATE_CREATED) AS FIELD_DATE,
              CONCAT(CONCAT(e2.FIRST_NAME, ' '), e2.LAST_NAME) AS PHYSICIAN_NAME, e2.FIRST_NAME AS PH_FIRST_NAME, e2.LAST_NAME AS PH_LAST_NAME, e2.IMAGE_URL AS PHYSICIAN_IMAGE,
              CONCAT(CONCAT(p.LAST_NAME, ', '), p.FIRST_NAME) AS PATIENT_NAME, p.IMAGE_URL AS PATIENT_IMAGE FROM EPRESCRIPTIONS e
              INNER JOIN VISITS v ON e.VISIT_ID = v.ID INNER JOIN PATIENTS p ON v.PATIENT_ID = p.ID
              INNER JOIN EMPLOYEES e2 ON e.CREATED_BY_ID = e2.ID
              INNER JOIN EMPLOYEE_ROLE er ON e2.EMPLOYEE_ROLE_ID = er.ID
              WHERE e.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
              AND LOWER(er.NAME) = 'doctor'
              AND TRUNC(e.DATE_CREATED) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
              AND TRUNC(e.DATE_CREATED) <= TO_DATE('${toDate}', 'YYYY-MM-DD')
              ${genderQuery}
              ${ageQuery}
              `
      : `SELECT d.DIAGNOSIS AS REPORT_FIELD, TRUNC(d.DATE_CREATED) AS FIELD_DATE, CONCAT(CONCAT(e2.FIRST_NAME, ' '), e2.LAST_NAME)
              AS PHYSICIAN_NAME, e2.FIRST_NAME AS PH_FIRST_NAME, e2.LAST_NAME AS PH_LAST_NAME, e2.IMAGE_URL AS PHYSICIAN_IMAGE,
              CONCAT(CONCAT(p.LAST_NAME, ', '), p.FIRST_NAME) AS PATIENT_NAME, p.IMAGE_URL AS PATIENT_IMAGE 
              FROM DIAGNOSIS d INNER JOIN VISITS v ON d.VISIT_ID = v.ID INNER JOIN PATIENTS p ON v.PATIENT_ID = p.ID
              INNER JOIN EMPLOYEES e2 ON d.CREATED_BY_ID = e2.ID
              INNER JOIN EMPLOYEE_ROLE er ON e2.EMPLOYEE_ROLE_ID = er.ID
              WHERE e2.HEALTHCARE_FACILITY_ID = ${healthcare_facility_id}
              AND LOWER(er.NAME) = 'doctor'
              AND TRUNC(d.DATE_CREATED) >= TO_DATE('${fromDate}', 'YYYY-MM-DD') 
              AND TRUNC(d.DATE_CREATED) <= TO_DATE('${toDate}', 'YYYY-MM-DD')
              ${genderQuery}
              ${ageQuery}
                    `
    const queryResult = await connDb(query, [])
    if (queryResult?.rows) {
      const data = queryResult?.rows
      return responseSuccess(res, { data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const reporting = async (req, res) => {
  const { subCategoryId } = req.body
  const { PATIENT_DIAGNOSIS, PATIENT_ALLERGIES, EMPLOYEE_REPORTS,
    PATIENT_DISCHARGED, ADMISSION_BILL, MORTUARY_ADMISSION_BILL,
    VISITS_BILL, BILL_PAY_STATUS, REVENUE_BILL, PHYSICIAN_BILL, PATIENT_DEMOGRAPHICS_REPORTS, PATIENT_MEDICATIONS } = reportingSubCategory

  switch (subCategoryId) {
    case PATIENT_DIAGNOSIS:
      return patientDiagnosis(req, res)
    case PATIENT_DEMOGRAPHICS_REPORTS:
      return patientDemographicReports(req, res)
    case PATIENT_ALLERGIES:
      return patientAllergies(req, res)
    case PATIENT_MEDICATIONS:
      return patientMedications(req, res)
    // case PATIENT_ADMISSIONS:
    //   return patientAdmissions(req, res)
    case PATIENT_DISCHARGED:
      return patientDischarged(req, res)
    case ADMISSION_BILL:
    case MORTUARY_ADMISSION_BILL:
      return admissionBill(req, res)
    case VISITS_BILL:
      return visitsBill(req, res)
    case BILL_PAY_STATUS:
      return patientBillStatus(req, res)
    case REVENUE_BILL:
      return menuBill(req, res)
    case PHYSICIAN_BILL:
      return physicianReport(req, res)
    case EMPLOYEE_REPORTS:
      return employeeReports(req, res)
    default:
      return patientDiagnosis(req, res)
  }
}

export const getReportFilterData = async (req, res) => {
  const { healthcare_facility_id } = req.body
  try {
    const result = await connDb(
      `SELECT d.*,p.FIRST_NAME,p.LAST_NAME,p.CITY FROM DIAGNOSIS d 
      LEFT JOIN VISITS v on d.VISIT_ID = v.ID
      LEFT JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
      WHERE p.HEALTHCARE_FACILITY_ID=:1`,
      [healthcare_facility_id],
    )

    if (result?.rows) {
      const data = result.rows

      return responseSuccess(res, { data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log({ err })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}
