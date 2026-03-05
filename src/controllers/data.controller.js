import httpStatus from 'http-status'
import { generate } from 'generate-password'
import bcrypt from 'bcryptjs'
import axios from 'axios'
import FormData from 'form-data'
import _ from 'lodash'
import oracledb from 'oracledb'
import moment from 'moment'
import { connDb } from '../../services/db.js'
import constants, { APPOINTMENT_STATUS, COMMON } from '../constants/constants.js'
import messages from '../constants/messages.js'
import { responseError, responseSuccess } from '../helpers/response.js'
import { generatePassword } from '../repository/data.repositories.js'
import { sendEmailVerificationCodeEmployeeLogin } from '../repository/ha.repositories.js'

export const view = async (req, res) => {
  const { table } = req.params
  const { id } = req.params

  const result = await connDb(`select * from ${table} where id=:id`, [id])

  if (result?.rows) {
    const data = result.rows
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
}

export const viewRawId = async (req, res) => {
  const { table } = req.params
  const { id } = req.params

  const result = await connDb(`select * from ${table} where rowid=:id`, [id])

  if (result?.rows) {
    const data = result.rows
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
}

export const list = async (req, res) => {
  const { table } = req.params
  const result = await connDb(`select * from ${table}`, [])
  if (result?.rows) {
    const data = result.rows
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
}

export const listWithId = async (req, res) => {
  const { id, id_name, table } = req.body

  const result = await connDb(`select * from ${table} where ${id_name}=:id`, [id])

  if (result?.rows) {
    const data = result.rows
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
}

export const multipleListWithId = async (req, res) => {
  const data = req.body // array data consist of id,id_name and table
  const connection = await oracledb.getConnection('hrpool')
  try {
    let obj = {}
    await Promise.all(
      data.map(async (a) => {
        const arr = await connection.execute(`select * from ${a.table} where ${a.id_name}=:id`, [a.id])
        obj = { ...obj, [a.table]: arr.rows }
        return ''
      }),
    )
    return responseSuccess(res, { obj, status: COMMON.SUCCESS })
  } catch (e) {
    console.log(e)
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } finally {
    connection.close()
  }
}

export const multipleUpdate = async (req, res) => {
  const data = req.body // array data consist of id,id_name and table
  const connection = await oracledb.getConnection('hrpool')
  try {
    const result = await Promise.all(
      data.map(async (a) => {
        await connection.execute(
          `update ${a.table} set ${a.column} = :1
        where ${a.id_name}=:2`,
          [a.column_value, a.id],
        )
      }),
    )

    if (!_.isEmpty(result)) {
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseSuccess(res, {
      data: 'Empty !',
      status: COMMON.SUCCESS,
    })
  } catch (e) {
    console.log(e)
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } finally {
    connection.close()
  }
}

export const deletion = async (req, res) => {
  const { table } = req.params
  const { id } = req.params

  const result = await connDb(`delete from ${table} where id=:id`, [id])

  if (result?.rowsAffected) {
    return responseSuccess(res, {
      status: constants.loginStatus.success,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const update = async (req, res) => {
  res.send('Not yet working!')
}

export const createAuth = async (req, res) => {
  const { email, user_role } = req.body
  const password = generatePassword()
  const status = 1

  const result = await connDb(
    'insert into auth (email,password,status, user_role,date_created) VALUES(:1,:2,:3,:4,LOCALTIMESTAMP(2))',
    [email, password, status, user_role],
  )

  if (result) {
    const rowId = result.lastRowid
    return { rowId, status: constants.loginStatus.success }
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createAuthWithEmail = async (req, res) => {
  const { email, user_role } = req.body
  const password = generate({
    length: 8,
    numbers: true,
  })
  const hashPassword = bcrypt.hashSync(password, 8)
  // status 2 for new employee
  const status = 2

  const result = await connDb(
    'insert into auth (email,password,status, user_role,date_created) VALUES(:1,:2,:3,:4,LOCALTIMESTAMP(2))',
    [email, hashPassword, status, user_role],
  )

  if (result) {
    const rowId = result.lastRowid
    sendEmailVerificationCodeEmployeeLogin(email, password, req.body)

    return { rowId, status: constants.loginStatus.success }
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createPatient = async (req, res) => {
  const data = req.body

  const {
    ID,
    FIRST_NAME,
    LAST_NAME,
    BIRTH_DATE,
    GENDER,
    PHONE_NUMBER,
    COUNTRY,
    CITY,
    OCCUPATION,
    BIRTH_PLACE,
    EMERGENCY_CONTACT_PERSON,
    EMERGENCY_CONTACT_NUMBER,
    PATIENT_ID,
    CREATED_BY_ID,
    HEALTHCARE_FACILITY_ID,
    AGE,
    IMAGE_URL,
    QUICK_NOTES,
    STATUS,
    TAGS,
    ASSIGNMENT_STATUS,
    IS_LATEST_DATA,
    ADDRESS,
    IS_LOCAL,
    PVT,
  } = data

  const patientBindsCreate = [
    FIRST_NAME,
    LAST_NAME,
    BIRTH_DATE,
    GENDER,
    PHONE_NUMBER,
    COUNTRY,
    CITY,
    OCCUPATION,
    BIRTH_PLACE,
    EMERGENCY_CONTACT_PERSON,
    EMERGENCY_CONTACT_NUMBER,
    PATIENT_ID,
    CREATED_BY_ID,
    HEALTHCARE_FACILITY_ID,
    AGE,
    IMAGE_URL,
    ADDRESS,
    IS_LOCAL,
  ]

  const connection = await oracledb.getConnection('hrpool')

  // UPDATE
  if (_.has(req.body, 'ID')) {
    const patientBinds = [
      FIRST_NAME,
      LAST_NAME,
      BIRTH_DATE,
      GENDER,
      PHONE_NUMBER,
      COUNTRY,
      CITY,
      OCCUPATION,
      BIRTH_PLACE,
      EMERGENCY_CONTACT_PERSON,
      EMERGENCY_CONTACT_NUMBER,
      AGE,
      IMAGE_URL,
      ADDRESS,
      IS_LOCAL,
      ID,
    ]
    try {
      // PATIENT
      await connection.execute(
        `update patients SET first_name=:1,last_name=:2,birth_date=:3,gender=:4,phone_number=:5,country=:6,city=:7,occupation=:8,birth_place=:9,
          emergency_contact_person=:10,emergency_contact_number=:11,age=:12,image_url=:13,
          address=:14,is_local=:15 WHERE id=:16`,
        patientBinds,
      )

      const patientData = await connection.execute('select * from patients where id=:id', [ID])

      // // VISIT
      // await connection.execute('update visits SET patient_id=:1,quick_notes=:2,tags=:3,pvt=:4 WHERE id=:5', [
      //   ID,
      //   QUICK_NOTES,
      //   TAGS,
      //   PVT,
      //   data.VISIT_ID,
      // ]);

      // const visitData = await connection.execute('select * from visits where id=:id', [data.VISIT_ID]);

      return responseSuccess(res, {
        status: constants.loginStatus.success,
        patientData: patientData.rows[0],
        // visitData: visitData.rows[0],
      })
    } catch (err) {
      console.log(err.message)
      return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
    } finally {
      connection.close()
    }
  }

  try {
    // PATIENT CREATE
    const createPatientResult = await connection.execute(
      `insert into patients (first_name,last_name,birth_date,gender,phone_number,country,city,occupation,birth_place,
        emergency_contact_person,emergency_contact_number,patient_id,created_by_id,healthcare_facility_id,age,image_url,
        address,is_local,date_created)
        VALUES ( :1, :2, :3, :4, :5, :6, :7, :8, :9, :10, :11, :12, :13, :14, :15,:16,:17,:18, LOCALTIMESTAMP(2))`,
      patientBindsCreate,
    )

    const patientData = await connection.execute('select * from patients where rowid=:id', [
      createPatientResult.lastRowid,
    ])

    // const patientId = patientData.rows[0].ID;

    // // VISIT
    // const createVisitResult = await connection.execute(
    //   'insert into visits (patient_id, quick_notes, status, tags, created_by_id, pvt, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5,:v6, LOCALTIMESTAMP(2))',
    //   [patientId, QUICK_NOTES, STATUS, TAGS, CREATED_BY_ID, PVT],
    // );

    // const visitData = await connection.execute('select * from visits where rowid=:id', [createVisitResult.lastRowid]);
    // const visitId = visitData.rows[0].ID;

    // // ASSIGNMENT
    // const createAssignmentResult = await connection.execute(
    //   'insert into assignments (status, created_by_id, visit_id, is_latest_data, date_created) VALUES ( :1,:2, :3, :4, LOCALTIMESTAMP(2))',
    //   [ASSIGNMENT_STATUS, CREATED_BY_ID, visitId, IS_LATEST_DATA],
    // );

    // const assignmentData = await connection.execute('select * from assignments where rowid=:id', [
    //   createAssignmentResult.lastRowid,
    // ]);

    // const assignmentId = assignmentData.rows[0].ID;

    // await connection.execute(
    //   `insert into APPOINTMENT (SCHEDULE_DATE, STATUS, VISIT_ID, ASSIGNMENT_ID,
    //     HEALTHCARE_FACILITY_ID,CREATED_BY_ID, date_created) VALUES ( :v1, :v2, :v3, :v4,
    //       :v5, :v6, LOCALTIMESTAMP(2))`,
    //   [String(moment().format('YYYY-MM-DD')), String(APPOINTMENT_STATUS.SCHEDULE), visitId, assignmentId, HEALTHCARE_FACILITY_ID,
    //     CREATED_BY_ID],
    // );

    return responseSuccess(res, {
      status: constants.loginStatus.success,
      patientData: patientData.rows[0],
      // visitData: visitData.rows[0],
      // assignmentData: assignmentData.rows[0],
    })
  } catch (err) {
    console.log(err.message)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
  } finally {
    connection.close()
  }
}

export const getEmployeeById = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { id } = req.body
  try {
    const result = await connection.execute(
      `SELECT e.*, er.NAME AS EMPLOYEE_ROLE_NAME, hf.NAME AS FACILITY_NAME, hf.LOGO_URL AS FACILITY_LOGO, hf.STATE AS FACILITY_STATE, hf.CITY AS FACILITY_CITY, hf.STREET 
      AS FACILITY_STREET, hf.COUNTRY AS FACILITY_COUNTRY FROM EMPLOYEES e
          LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID
          LEFT JOIN HEALTHCARE_FACILITY hf ON e.HEALTHCARE_FACILITY_ID = hf.ID
          WHERE e.ID = :1`,
      [id],
    )
    const data = result.rows
    return responseSuccess(res, { data, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const searchPatient = async (req, res) => {
  const { type, name, patient_id, facility_id } = req.body
  const connection = await oracledb.getConnection('hrpool')

  try {
    let patientData = []
    const hospitalFacility = await connection.execute('SELECT * FROM HEALTHCARE_FACILITY hf WHERE hf.ID=:1', [
      facility_id,
    ])
    const facilityGroupId = hospitalFacility.rows[0].HEALTHCARE_GROUP_ID

    let query = ''
    let dependencies = []

    if (facilityGroupId === 1) {
      query = ' WHERE hf.ID =:1 '
      dependencies = [facility_id]
    } else {
      query = ' INNER JOIN HEALTHCARE_GROUP hg ON hf.HEALTHCARE_GROUP_ID = hg.ID WHERE hg.ID =:1 '
      dependencies = [facilityGroupId]
    }

    if (type === 'id') {
      dependencies.push(patient_id)
      patientData = await connection.execute(
        `SELECT * FROM PATIENTS p
      INNER JOIN HEALTHCARE_FACILITY hf ON p.HEALTHCARE_FACILITY_ID = hf.ID ${query}
       AND p.PATIENT_ID=:2`,
        dependencies,
      )
    } else {
      patientData = await connection.execute(
        `SELECT * FROM PATIENTS p
          INNER JOIN HEALTHCARE_FACILITY hf ON p.HEALTHCARE_FACILITY_ID = hf.ID
          ${query} AND (LOWER(p.FIRST_NAME) LIKE LOWER('%${name}%')
          OR LOWER(p.LAST_NAME) LIKE LOWER('%${name}%'))`,
        dependencies,
      )
    }
    // console.log({patientData: patientData.rows})

    return responseSuccess(res, {
      status: constants.loginStatus.success,
      patientData: patientData.rows,
    })
  } catch (err) {
    console.log('error', err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error + err)
  } finally {
    connection.close()
  }
}

export const setPatientInsurance = async (req, res) => {
  const data = req.body
  const {
    TYPE,
    COMPANY_NAME,
    INSURANCE_TYPE,
    ACCOUNT_NUMBER,
    CATEGORY,
    DEPENDENT,
    CIT_ID,
    INSURANCE_COMPANY,
    CREATED_BY_ID,
    HEALTHCARE_FACILITY_ID,
    PATIENT_ID,
  } = data
  const connection = await oracledb.getConnection('hrpool')

  try {
    // UPDATE
    if (_.has(data, 'ID')) {
      await connection.execute(
        `update patient_insurance SET type=:1,company_name=:2,insurance_type=:3,account_number=:4,
        category=:5,dependent=:6,CIT_ID=:7,insurance_company=:8 WHERE id=:9`,
        [
          data.TYPE,
          data.COMPANY_NAME,
          data.INSURANCE_TYPE,
          data.ACCOUNT_NUMBER,
          data.CATEGORY,
          data.DEPENDENT,
          data.CIT_ID,
          data.INSURANCE_COMPANY,
          data.ID,
        ],
      )

      const insuranceData = await connection.execute('select * from patient_insurance where id=:1', [data.ID])

      return responseSuccess(res, {
        status: constants.loginStatus.success,
        insuranceData: insuranceData.rows[0],
      })
    }
    // CREATE
    const createPatientInsuranceResult = await connection.execute(
      `insert into patient_insurance (type,company_name,insurance_type,account_number,
        category,dependent,CIT_ID,insurance_company,created_by_id,healthcare_facility_id,patient_id,date_created)
          VALUES (:1, :2, :3, :4, :5, :6, :7, :8, :9, :10, :11, LOCALTIMESTAMP(2))`,
      [
        TYPE,
        COMPANY_NAME,
        INSURANCE_TYPE,
        ACCOUNT_NUMBER,
        CATEGORY,
        DEPENDENT,
        CIT_ID,
        INSURANCE_COMPANY,
        CREATED_BY_ID,
        HEALTHCARE_FACILITY_ID,
        PATIENT_ID,
      ],
    )

    const insuranceData = await connection.execute('select * from patient_insurance where rowid=:id', [
      createPatientInsuranceResult.lastRowid,
    ])

    return responseSuccess(res, {
      status: constants.loginStatus.success,
      insuranceData: insuranceData.rows[0],
    })
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error + err)
  } finally {
    connection.close()
  }
}

// PATIENT LIST NEW
export const getPatientList = async (req, res) => {
  const { healthcare_facility_id, isAll } = req.body
  const connection = await oracledb.getConnection('hrpool')

  // isAll is for admitted patient

  const str = isAll
    ? `WHERE p.HEALTHCARE_FACILITY_ID =:1
  AND v.STATUS = 'OPEN'
  AND a.STATUS != 'FOR_MORTUARY' AND ad.ID IS NOT NULL `
    : 'WHERE p.HEALTHCARE_FACILITY_ID =:1'

  try {
    oracledb.autoCommit = false

    const result = await connection.execute(
      `
      SELECT p.ID,pi.ID AS PATIENT_INSURANCE_ID,a.ID AS ASSIGNMENT_ID,v.ID AS VISIT_ID,p.FIRST_NAME,p.LAST_NAME,p.BIRTH_DATE,p.GENDER,
      p.CITY,p.COUNTRY,p.DATE_CREATED,p.IMAGE_URL,p.CREATED_BY_ID,p.PATIENT_ID,p.OCCUPATION,p.EMERGENCY_CONTACT_PERSON,
      p.EMERGENCY_CONTACT_NUMBER,p.PHONE_NUMBER,p.HEALTHCARE_FACILITY_ID,p.AGE,p.BIRTH_PLACE,
      pi.TYPE AS PI_TYPE,pi.COMPANY_NAME AS PI_COMPANY_NAME,pi.INSURANCE_TYPE AS PI_INSURANCE_TYPE,pi.ACCOUNT_NUMBER AS PI_ACCOUNT_NUMBER,
      pi.DEPENDENT AS PI_DEPENDENT,pi.CATEGORY AS PI_CATEGORY,pi.PATIENT_ID AS PI_PATIENT_ID, pi.INSURANCE_COMPANY AS PI_INSURANCE_COMPANY,
      a.STATUS AS A_STATUS, a.ASSIGNED_TO_ID AS A_ASSIGNED_TO_ID,a.VISIT_ID AS A_VISIT_ID,a.DATE_CREATED AS A_DATE_CREATED,
      v.DATE_CREATED AS V_DATE_CREATED,v.QUICK_NOTES AS V_QUICK_NOTES,v.STATUS AS V_STATUS,v.TAGS AS V_TAGS,v.CREATED_BY_ID AS V_CREATED_BY_ID,
      v.WEIGHT AS V_WEIGHT,v.HEIGHT AS V_HEIGHT,v.BMI AS V_BMI,v.BLOOD_PRESSURE AS V_BLOOD_PRESSURE,v.HEART_RATE AS V_HEART_RATE,
      v.TEMPERATURE AS V_TEMPERATURE,v.HAS_PREEXISTING_CONDITIONS AS V_HAS_PREEXISTING_CONDITIONS,v.OTHER_ILLNESSES AS V_OTHER_ILLNESSES,
      v.SMOKER_OR_DRINKER AS V_SMOKER_OR_DRINKER,v.HAS_PAIN AS V_HAS_PAIN,v.PAIN_DESCRIPTION AS V_PAIN_DESCRIPTION,v.SURGERY_DESCRIPTION AS V_SURGERY_DESCRIPTION,
      v.HAD_SURGERIES_BEFORE AS V_HAD_SURGERIES_BEFORE,v.PATIENT_ID AS V_PATIENT_ID,v.PVT AS V_PVT
      FROM PATIENTS p
      LEFT JOIN PATIENT_INSURANCE pi ON pi.PATIENT_ID = p.ID
      LEFT JOIN (SELECT * FROM VISITS z 
        WHERE date_created = (select max(date_created) as max_date 
        FROM VISITS y 
        WHERE y.PATIENT_ID = z.PATIENT_ID 
        GROUP BY PATIENT_ID)) v ON v.PATIENT_ID = p.ID
      LEFT JOIN (SELECT * FROM ASSIGNMENTS z 
      WHERE date_created = (select max(date_created) as max_date 
      FROM ASSIGNMENTS y 
      WHERE y.visit_id = z.visit_id 
      GROUP BY visit_id)) a ON v.ID = a.VISIT_ID
      LEFT JOIN (SELECT * FROM ADMISSION z 
      WHERE DATE_REQUESTED = (select max(DATE_REQUESTED) as max_date 
      FROM ADMISSION y 
      WHERE y.visit_id = z.visit_id 
      GROUP BY visit_id)) ad ON ad.VISIT_ID = v.ID
      ${str}`,
      [healthcare_facility_id],
      { autoCommit: true },
    )

    const patientAttr = [
      'ID',
      'FIRST_NAME',
      'LAST_NAME',
      'BIRTH_DATE',
      'GENDER',
      'CITY',
      'COUNTRY',
      'DATE_CREATED',
      'IMAGE_URL',
      'CREATED_BY_ID',
      'PATIENT_ID',
      'OCCUPATION',
      'EMERGENCY_CONTACT_PERSON',
      'EMERGENCY_CONTACT_NUMBER',
      'PHONE_NUMBER',
      'HEALTHCARE_FACILITY_ID',
      'AGE',
      'BIRTH_PLACE',
    ]

    const patientInsuranceAttr = [
      'PATIENT_INSURANCE_ID',
      'PI_TYPE',
      'PI_COMPANY_NAME',
      'PI_INSURANCE_TYPE',
      'PI_ACCOUNT_NUMBER',
      'PI_DEPENDENT',
      'PI_CATEGORY',
      'PI_PATIENT_ID',
      'PI_INSURANCE_COMPANY',
    ]

    const assignmentAttr = [
      'ASSIGNMENT_ID',
      'A_STATUS',
      'A_ASSIGNED_TO_ID',
      'A_IS_LATEST_DATA',
      'A_VISIT_ID',
      'A_DATE_CREATED',
    ]

    const visitAttr = [
      'VISIT_ID',
      'V_DATE_CREATED',
      'V_QUICK_NOTES',
      'V_STATUS',
      'V_TAGS',
      'V_CREATED_BY_ID',
      'V_WEIGHT',
      'V_HEIGHT',
      'V_BMI',
      'V_BLOOD_PRESSURE',
      'V_HEART_RATE',
      'V_TEMPERATURE',
      'V_HAS_PREEXISTING_CONDITIONS',
      'V_OTHER_ILLNESSES',
      'V_SMOKER_OR_DRINKER',
      'V_HAS_PAIN',
      'V_PAIN_DESCRIPTION',
      'V_SURGERY_DESCRIPTION',
      'V_HAD_SURGERIES_BEFORE',
      'V_PATIENT_ID',
      'V_PVT',
    ]
    // console.log(attArr)

    const patientData = await Promise.all(
      result.rows.map((item) => {
        let obj = {}
        _.mapKeys(item, (v, k) => {
          if (patientAttr.includes(k)) {
            obj = { ...obj, [k]: v }
          }

          if (k === 'A_ASSIGNED_TO_ID') {
            obj = { ...obj, ASSIGNED_ID: v }
          }
        })
        return obj
      }),
    )

    const patientInsuranceData = await Promise.all(
      result.rows.map((item) => {
        let obj = {}
        _.mapKeys(item, (v, k) => {
          if (k === 'PATIENT_INSURANCE_ID') {
            return (obj = { ...obj, ID: parseInt(v) || null })
          }

          if (patientInsuranceAttr.includes(k)) {
            obj = { ...obj, [k.replace('PI_', '')]: v }
          }
          return ''
        })
        return obj
      }),
    )

    const assignmentData = await Promise.all(
      result.rows.map((item) => {
        let obj = {}
        _.mapKeys(item, (v, k) => {
          if (k === 'ASSIGNMENT_ID') {
            return (obj = { ...obj, ID: parseInt(v) })
          }

          if (assignmentAttr.includes(k)) {
            obj = { ...obj, [k.replace('A_', '')]: v }
          }
          return ''
        })
        return obj
      }),
    )

    const visitData = await Promise.all(
      result.rows.map((item) => {
        let obj = {}
        _.mapKeys(item, (v, k) => {
          if (k === 'VISIT_ID') {
            return (obj = { ...obj, ID: parseInt(v) })
          }

          if (visitAttr.includes(k)) {
            obj = { ...obj, [k.replace('V_', '')]: v }
          }
          return ''
        })
        return obj
      }),
    )

    return responseSuccess(res, {
      status: constants.loginStatus.success,
      patientData,
      patientInsuranceData: patientInsuranceData.filter((i) => i.ID),
      assignmentData,
      visitData,
    })
  } catch (err) {
    console.log('result', err)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
  } finally {
    oracledb.autoCommit = true
    connection.close()
  }
}

// PATIENT LIST diagnosis etc.....
// export const getPatientListOtherDetails = async (req, res) => {};

export const updatePatient = async (req, res) => {
  console.log('updatePatient', req.body)
  try {
    const {
      FIRST_NAME,
      LAST_NAME,
      BIRTH_DATE,
      BIRTH_PLACE,
      GENDER,
      CITY,
      COUNTRY,
      IMAGE_URL,
      PATIENT_ID,
      OCCUPATION,
      EMERGENCY_CONTACT_PERSON,
      EMERGENCY_CONTACT_NUMBER,
      PHONE_NUMBER,
      ID,
    } = req.body

    const result = await connDb(
      `update patients SET 
        FIRST_NAME=:FIRST_NAME,
        LAST_NAME=:LAST_NAME,
        BIRTH_DATE=:BIRTH_DATE,
        BIRTH_PLACE=:BIRTH_PLACE,
        GENDER=:GENDER,
        CITY=:CITY,
        COUNTRY=:COUNTRY,
        IMAGE_URL=:IMAGE_URL, 
        PATIENT_ID=:PATIENT_ID,
        OCCUPATION=:OCCUPATION,
        EMERGENCY_CONTACT_PERSON=:EMERGENCY_CONTACT_PERSON,
        EMERGENCY_CONTACT_NUMBER=:EMERGENCY_CONTACT_NUMBER,
        PHONE_NUMBER=:PHONE_NUMBER
        WHERE ID=:ID`,
      [
        FIRST_NAME,
        LAST_NAME,
        BIRTH_DATE,
        BIRTH_PLACE,
        GENDER,
        CITY,
        COUNTRY,
        IMAGE_URL,
        PATIENT_ID,
        OCCUPATION,
        EMERGENCY_CONTACT_PERSON,
        EMERGENCY_CONTACT_NUMBER,
        PHONE_NUMBER,
        ID,
      ],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from patients where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message ?? messages.generalMessage.Error)
  }
}

export const createVisit = async (req, res) => {
  const { PATIENT_ID, QUICK_NOTES, STATUS, TAGS, CREATED_BY_ID } = req.body

  const result = await connDb(
    'insert into visits (patient_id, quick_notes, status, tags, created_by_id, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, LOCALTIMESTAMP(2))',
    [PATIENT_ID, QUICK_NOTES, STATUS, TAGS, CREATED_BY_ID],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: constants.loginStatus.success,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const editPatientUpdateVisit = async (req, res) => {
  console.log('editPatientUpdateVisit', req.body)
  try {
    const { PATIENT_ID, QUICK_NOTES, TAGS, ID } = req.body

    const result = await connDb(
      `update visits SET 
        PATIENT_ID=:PATIENT_ID,
        QUICK_NOTES=:QUICK_NOTES,
        TAGS=:TAGS
        WHERE ID=:ID`,
      [PATIENT_ID, QUICK_NOTES, TAGS, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from visits where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message ?? messages.generalMessage.Error)
  }
}
export const updateVisitDetails = async (req, res) => {
  try {
    const { STATUS, TAGS, PVT, HEALTH_CONDITION, ID } = req.body
    console.log({ reqBody: req.body })

    const result = await connDb(
      `update visits SET 
        STATUS=:STATUS,
        TAGS=:TAGS,
        PVT=:PVT,
        HEALTH_CONDITION=:HEALTH_CONDITION
        WHERE ID=:ID`,
      [STATUS, TAGS, PVT, HEALTH_CONDITION, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from visits where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows
        console.log({ data })

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message ?? messages.generalMessage.Error)
  }
}

export const addMedicalHistory = async (req, res) => {
  try {
    const {
      HAS_PREEXISTING_CONDITIONS,
      OTHER_ILLNESSES,
      SMOKER_OR_DRINKER,
      HAS_PAIN,
      PAIN_DESCRIPTION,
      SURGERY_DESCRIPTION,
      HAD_SURGERIES_BEFORE,
      VISIT_ID,
    } = req.body

    const result = await connDb(
      `UPDATE VISITS SET HAS_PREEXISTING_CONDITIONS=:1,OTHER_ILLNESSES=:2,SMOKER_OR_DRINKER=:3,HAS_PAIN=:4,PAIN_DESCRIPTION=:5,
      SURGERY_DESCRIPTION=:6,HAD_SURGERIES_BEFORE=:7 WHERE ID=:8`,
      [
        HAS_PREEXISTING_CONDITIONS,
        OTHER_ILLNESSES,
        SMOKER_OR_DRINKER,
        HAS_PAIN,
        PAIN_DESCRIPTION,
        SURGERY_DESCRIPTION,
        HAD_SURGERIES_BEFORE,
        VISIT_ID,
      ],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from visits where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const createAssignment = async (req, res) => {
  const { STATUS, ASSIGNED_TO_ID, CREATED_BY_ID, VISIT_ID, IS_LATEST_DATA } = req.body

  const result = await connDb(
    'insert into assignments (status, assigned_to_id, created_by_id, visit_id, is_latest_data, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, LOCALTIMESTAMP(2))',
    [STATUS, ASSIGNED_TO_ID, CREATED_BY_ID, VISIT_ID, IS_LATEST_DATA],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: constants.loginStatus.success,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createNextAssignmentData = async (req, res) => {
  const { STATUS, ASSIGNED_TO_ID, CREATED_BY_ID, VISIT_ID, IS_LATEST_DATA } = req.body
  try {
    const result = await connDb('UPDATE ASSIGNMENTS SET is_latest_data=:v1 WHERE visit_id=:v2', [0, VISIT_ID])
    if (result?.rowsAffected) {
      // Create a new assignment data
      const result2 = await connDb(
        `insert into assignments (status, assigned_to_id, created_by_id, visit_id, is_latest_data, date_created) 
        VALUES ( :v1, :v2, :v3, :v4, :v5, LOCALTIMESTAMP(2))`,
        [STATUS, ASSIGNED_TO_ID, CREATED_BY_ID, VISIT_ID, IS_LATEST_DATA],
      )

      if (result2?.rowsAffected) {
        const rowId = result2.lastRowid

        const result3 = await connDb('select * from assignments where rowid=:id', [rowId])

        if (result3?.rows) {
          const data = result3.rows
          return responseSuccess(res, {
            data,
            status: COMMON.SUCCESS,
          })
        }
        return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const createNewLabRequest = async (req, res) => {
  const data = req.body
  const connection = await oracledb.getConnection('hrpool')

  try {
    await Promise.all(
      data.map(async (item) => {
        const { laboratory } = item
        const { CATEGORY, REQUEST_ID, PATIENT_ID, NAME, VISIT_ID, CREATED_BY_ID, HOSPITAL_FACILITY_ID, SESSION_ID } =
          laboratory

        const billing = await connection.execute(
          `insert into billable_items (VISIT_ID,QUANTITY,UNIT,ASSIGNED_TO_ID,
              DEPARTMENT_ITEM_ID,IS_PAID,HEALTHCARE_FACILITY_ID,
              CREATED_BY_ID, DATE_ASSIGNED)
           VALUES (:1, :2, :3, :4,:5,:6,:7,:8, LOCALTIMESTAMP(2))`,
          Object.values(item.billing),
        )

        const rowId = billing.lastRowid
        const billingResult = await connection.execute('select * from billable_items where rowid=:id', [rowId])
        const billingData = billingResult.rows[0]

        const lab = await connection.execute(
          `insert into laboratories (category, request_id, patient_id, name, visit_id, created_by_id,
            hospital_facility_id, billable_item_id, session_id, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, :v6, :v7, :v8, :v9, LOCALTIMESTAMP(2))`,
          [
            CATEGORY,
            REQUEST_ID,
            PATIENT_ID,
            NAME,
            VISIT_ID,
            CREATED_BY_ID,
            HOSPITAL_FACILITY_ID,
            billingData.ID,
            SESSION_ID,
          ],
        )

        const rowId2 = lab.lastRowid
        const laboratoryResult = await connection.execute('select * from laboratories where rowid=:id', [rowId2])
        const laboratoryData = laboratoryResult.rows[0]

        await connection.execute(
          'insert into laboratory_status (STATUS,CREATED_BY_ID,LABORATORY_REQUEST_ID,DATE_CREATED) VALUES(:1,:2,:3,LOCALTIMESTAMP(2))',
          ['forPayment', CREATED_BY_ID, laboratoryData.ID],
        )

        if (!_.isEmpty(item.visit_logs)) {
          await connection.execute(
            `insert into visit_logs (ADMISSION_ID, CREATED_BY_ID, NOTES, DATE_CREATED)
             VALUES (:1, :2, :3, LOCALTIMESTAMP(2))`,
            Object.values(item.visit_logs),
          )
        }
      }),
    )
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (err) {
    console.log(err.message)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
  } finally {
    connection.close()
  }
}

export const setMedicalProcedures = async (req, res) => {
  const data = req.body
  const connection = await oracledb.getConnection('hrpool')

  try {
    await Promise.all(
      data.map(async (item) => {
        const { procedures } = item
        const { PROCEDURE, NOTES, VISIT_ID, CREATED_BY_ID, HEALTHCARE_FACILITY_ID, SESSION_ID } = procedures

        const billing = await connection.execute(
          `insert into billable_items (VISIT_ID,QUANTITY,UNIT,ASSIGNED_TO_ID,
              DEPARTMENT_ITEM_ID,IS_PAID,HEALTHCARE_FACILITY_ID,
              CREATED_BY_ID, DATE_ASSIGNED)
           VALUES (:1, :2, :3, :4,:5,:6,:7,:8, LOCALTIMESTAMP(2))`,
          Object.values(item.billing),
        )
        const rowId = billing.lastRowid
        const billingResult = await connection.execute('select * from billable_items where rowid=:1', [rowId])
        const billingData = billingResult.rows[0]
        await connection.execute(
          `insert into MEDICAL_PROCEDURE (PROCEDURE, NOTES, VISIT_ID, CREATED_BY_ID,HEALTHCARE_FACILITY_ID,
           BILLABLE_ITEM_ID, SESSION_ID, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, :v6, :v7, LOCALTIMESTAMP(2))`,
          [PROCEDURE, NOTES, VISIT_ID, CREATED_BY_ID, HEALTHCARE_FACILITY_ID, billingData.ID, SESSION_ID],
        )

        if (!_.isEmpty(item.visit_logs)) {
          await connection.execute(
            `insert into visit_logs (ADMISSION_ID, CREATED_BY_ID, NOTES, DATE_CREATED)
             VALUES (:1, :2, :3, LOCALTIMESTAMP(2))`,
            Object.values(item.visit_logs),
          )
        }
      }),
    )
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (err) {
    console.log(err.message)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
  } finally {
    connection.close()
  }
}

export const createEprescriptionData = async (req, res) => {
  // const { MEDICINE, DOSAGE, NOTES, QUANTITY, FREQUENCY, VISIT_ID, CREATED_BY_ID } = req.body
  const data = req.body
  const connection = await oracledb.getConnection('hrpool')

  try {
    await Promise.all(
      data.map(async (item) => {
        const { prescription } = item
        const { MEDICINE, DOSAGE, NOTES, QUANTITY, FREQUENCY, VISIT_ID, CREATED_BY_ID, SESSION_ID } = prescription
        const billing = await connection.execute(
          `insert into billable_items (VISIT_ID,QUANTITY,UNIT,ASSIGNED_TO_ID,
            DEPARTMENT_ITEM_ID,IS_PAID,HEALTHCARE_FACILITY_ID,
            CREATED_BY_ID,INVENTORY_TYPE, DATE_ASSIGNED)
         VALUES (:1, :2, :3, :4,:5,:6,:7,:8,:9, LOCALTIMESTAMP(2))`,
          Object.values(item.billing),
        )

        const rowId = billing.lastRowid
        const billingResult = await connDb('select * from billable_items where rowid=:id', [rowId])
        const billingData = billingResult.rows[0]

        const finalObj = [
          MEDICINE,
          DOSAGE,
          NOTES,
          QUANTITY,
          VISIT_ID,
          CREATED_BY_ID,
          billingData.ID,
          billingData.HEALTHCARE_FACILITY_ID,
          FREQUENCY || '',
          SESSION_ID,
        ]

        await connection.execute(
          `insert into eprescriptions (medicine, dosage, notes, quantity,
            visit_id, created_by_id, BILLABLE_ITEM_ID, HEALTHCARE_FACILITY_ID, frequency, SESSION_ID, DATE_CREATED)
         VALUES ( :1, :2, :3, :4, :5, :6, :7,:8,:9, :10, LOCALTIMESTAMP(2))`,
          finalObj,
        )

        if (!_.isEmpty(item.visit)) {
          await connection.execute(
            `insert into visit_logs (ADMISSION_ID, CREATED_BY_ID, NOTES, DATE_CREATED)
           VALUES (:1, :2, :3, LOCALTIMESTAMP(2))`,
            Object.values(item.visit),
          )
        }
      }),
    )
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (err) {
    console.log(err.message)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
  } finally {
    connection.close()
  }
}

export const updateEprescriptionData = async (req, res) => {
  // const { MEDICINE, DOSAGE, NOTES, QUANTITY, FREQUENCY, VISIT_ID, CREATED_BY_ID } = req.body
  const data = req.body
  const connection = await oracledb.getConnection('hrpool')

  try {
    console.log('data', data.billing)
    if (!_.isEmpty(data.billing)){
      await connection.execute('UPDATE billable_items SET QUANTITY=:1 WHERE ID = :2', Object.values(data.billing))
    }
    await connection.execute(
      'UPDATE eprescriptions SET DOSAGE=:1,NOTES=:2,QUANTITY=:3,FREQUENCY=:4 WHERE ID = :5',
      Object.values(data.prescription),
    )

    if (!_.isEmpty(data.visit)) {
      await connection.execute(
        `insert into visit_logs (ADMISSION_ID, CREATED_BY_ID, NOTES, DATE_CREATED)
      VALUES (:1, :2, :3, LOCALTIMESTAMP(2))`,
        Object.values(data.visit),
      )
    }
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (err) {
    console.log(err.message)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`)
  } finally {
    connection.close()
  }
}

export const createAdmissionData = async (req, res) => {
  const {
    SPECIAL_INSTRUCTIONS,
    PREFERRED_ROOM_TYPE_ID,
    NOTES,
    REQUESTED_BY_ID,
    STATUS,
    PATIENT_ID,
    VISIT_ID,
    HEALTHCARE_FACILITY_ID,
    ADMITTED_BY_ID,
    ROOM_ADMITTED_ID,
  } = req.body

  const result = await connDb(
    `INSERT INTO admission (special_instructions, preferred_room_type_id, notes, requested_by_id, status, patient_id, visit_id, healthcare_facility_id, date_admitted, admitted_by_id, room_admitted_id, date_requested ) 
    VALUES 
    (:SPECIAL_INSTRUCTIONS, :PREFERRED_ROOM_TYPE_ID, :NOTES, :REQUESTED_BY_ID, :STATUS, :PATIENT_ID, :VISIT_ID, :HEALTHCARE_FACILITY_ID, LOCALTIMESTAMP(2), :ADMITTED_BY_ID, :ROOM_ADMITTED_ID, LOCALTIMESTAMP(2))`,
    [
      SPECIAL_INSTRUCTIONS,
      PREFERRED_ROOM_TYPE_ID,
      NOTES,
      REQUESTED_BY_ID,
      STATUS,
      PATIENT_ID,
      VISIT_ID,
      HEALTHCARE_FACILITY_ID,
      ADMITTED_BY_ID,
      ROOM_ADMITTED_ID,
    ],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid

    const result2 = await connDb('select * from admission where rowid=:id', [rowId])

    if (result2?.rows) {
      const data = result2.rows

      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const getDataForNurseCallOut = async (req, res) => {
  const HEALTHCARE_FACILITY_ID = req.params.healthcare_facility_id

  const result = await connDb(
    `select visits.*, assignments.*, patients.* 
      from visits, assignments, patients
      where visits.id = assignments.visit_id
      and visits.patient_id = patients.id
      and visits.status = 'OPEN'
      and patients.healthcare_facility_id = :healthcare_facility_id
      and assignments.is_latest_data = 1`,
    [HEALTHCARE_FACILITY_ID],
  )

  if (result?.rows) {
    const data = result.rows
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
}

export const updatePatienDetails = async (req, res) => {
  const { ID, WEIGHT, HEIGHT, BMI, BLOOD_PRESSURE, HEART_RATE, TEMPERATURE } = req.body

  try {
    const result = await connDb(
      `UPDATE VISITS SET WEIGHT=:weight, HEIGHT=:height, BMI=:bmi,BLOOD_PRESSURE=:blood_pressure, HEART_RATE=:heart_rate, TEMPERATURE=:temperature 
      WHERE ID=:id`,
      [WEIGHT, HEIGHT, BMI, BLOOD_PRESSURE, HEART_RATE, TEMPERATURE, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      return responseSuccess(res, { rowId }, messages.generalMessage.success)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const updateMedicine = async (req, res) => {
  console.log('updateMedicine', req.body)

  const { TYPE, ACTIVE, BRAND_NAME, STOCK_QUANTITY, PREFERRED_STOCK_QUANTITY, ID } = req.body

  try {
    const result = await connDb(
      `UPDATE medicines
        SET
            type = :TYPE,
            active = :ACTIVE,
            brand_name = :BRAND_NAME,
            stock_quantity = :STOCK_QUANTITY,
            preferred_stock_count = :PREFERRED_STOCK_QUANTITY
        WHERE
            id = :ID`,
      [TYPE, ACTIVE, BRAND_NAME, STOCK_QUANTITY, PREFERRED_STOCK_QUANTITY, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from medicines where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const updateAdmission = async (req, res) => {
  console.log('updateAdmission', req.body)

  const { PREFERRED_ROOM_TYPE_ID, NOTES, STATUS, ADMITTED_BY_ID, ROOM_ADMITTED_ID, ID } = req.body

  try {
    const result = await connDb(
      `UPDATE admission
        SET
            preferred_room_type_id = :v1,
            notes = :v2,
            status = :v3,
            admitted_by_id = :v4,
            room_admitted_id = :v5,
            date_admitted = LOCALTIMESTAMP(2)
        WHERE
                id = :v6`,
      [PREFERRED_ROOM_TYPE_ID, NOTES, STATUS, ADMITTED_BY_ID, ROOM_ADMITTED_ID, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from admission where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      console.log('result2?.rows not found', { result2 })
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    console.log('result?.rowsAffected not found', { result })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, err?.message ?? messages.generalMessage.Error)
  }
}
export const updatePricing = async (req, res) => {
  console.log('updatePricing', req.body)

  const { CATEGORY, TYPE, ITEM_CODE, DESCRIPTION, PRICE, DISCOUNTED_PRICE, ID } = req.body

  try {
    const result = await connDb(
      `UPDATE pricing
        SET
            category = :CATEGORY,
            type = :TYPE,
            item_code = :ITEM_CODE,
            description = :DESCRIPTION,
            price = :PRICE,
            discounted_price = :DISCOUNTED_PRICE
        WHERE
            id = :ID`,
      [CATEGORY, TYPE, ITEM_CODE, DESCRIPTION, PRICE, DISCOUNTED_PRICE, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from pricing where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const createSkeletalButtonData = async (req, res) => {
  const { NOTES, VISIT_ID, CREATED_BY_ID, LABEL, VALUE } = req.body

  const result = await connDb(
    'insert into skeletal_buttons (notes, visit_id, created_by_id, label, value, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, LOCALTIMESTAMP(2))',
    [NOTES, VISIT_ID, CREATED_BY_ID, LABEL, VALUE],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: constants.loginStatus.success,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createAllergiesData = async (req, res) => {
  const { ID, NAME, TYPE } = req.body

  const result = await connDb('insert into allergies (id, name, type) VALUES ( :v1, :v2, :v3)', [ID, NAME, TYPE])

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createMedicinesData = async (req, res) => {
  try {
    const { NAME, TYPE, ACTIVE, BRAND_NAME, STOCK_QUANTITY, PREFERRED_STOCK_COUNT } = req.body

    const result = await connDb(
      'insert into medicines (name, type, active, brand_name, stock_quantity, preferred_stock_count) VALUES ( :NAME, :TYPE, :ACTIVE, :BRAND_NAME, :STOCK_QUANTITY, :PREFERRED_STOCK_COUNT)',
      [NAME, TYPE, ACTIVE, BRAND_NAME, STOCK_QUANTITY, PREFERRED_STOCK_COUNT],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from medicines where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error.message)
  }
}

export const createMedicationData = async (req, res) => {
  const { MEDICINE_NAME, VISIT_ID, CREATED_BY_ID } = req.body

  const result = await connDb(
    'insert into medications (medicine_name, visit_id, created_by_id, date_created) VALUES ( :v1, :v2, :v3, LOCALTIMESTAMP(2))',
    [MEDICINE_NAME, VISIT_ID, CREATED_BY_ID],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createPatientAllerigesData = async (req, res) => {
  const { ALLERGY_AGENT, ALLERGY_TYPE, VISIT_ID, CREATED_BY_ID } = req.body

  const result = await connDb(
    'insert into patient_allergies (allergy_agent, allergy_type, visit_id, created_by_id, date_created) VALUES ( :v1, :v2, :v3, :v4, LOCALTIMESTAMP(2))',
    [ALLERGY_AGENT, ALLERGY_TYPE, VISIT_ID, CREATED_BY_ID],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createDiagnosisData = async (req, res) => {
  const { ENTITY_ID, DIAGNOSIS, VISIT_ID, CREATED_BY_ID, SESSION_ID } = req.body

  const result = await connDb(
    'insert into diagnosis (entity_id, diagnosis, visit_id, created_by_id, session_id, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, LOCALTIMESTAMP(2))',
    [ENTITY_ID, DIAGNOSIS, VISIT_ID, CREATED_BY_ID, SESSION_ID],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const createDiagnosisTreatmentData = async (req, res) => {
  const { TREATMENT, DIAGNOSIS_ID, VISIT_ID, CREATED_BY_ID } = req.body

  const result = await connDb(
    'insert into treatments (treatment, diagnosis_id, visit_id, created_by_id, date_created) VALUES ( :v1, :v2, :v3, :v4, LOCALTIMESTAMP(2))',
    [TREATMENT, DIAGNOSIS_ID, VISIT_ID, CREATED_BY_ID],
  )

  if (result?.rowsAffected) {
    const rowId = result.lastRowid
    return responseSuccess(res, {
      rowId,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
}

export const getIllnessData = async (req, res) => {
  console.log('getIllnessData')
  const { QUERY } = req.body

  try {
    const GET_TOKEN_URL = 'https://icdaccessmanagement.who.int/connect/token'
    const WHO_URL = 'https://id.who.int/'
    const SEARCH_ILLNESS_ENDPOINT = 'icd/entity/search'
    // This is a public free API so id and secret is fine
    const CLIENT_ID = 'ec040fa2-7fdb-4dd6-8dae-9f90465becb2_f6c6a16b-15c7-4bbd-a69a-59e98842549f'
    const CLIENT_SECRET = 'ehtqJkJNLNEFvjly8hkt0A5UpAFakC93VNxqmMsdbNo='

    var data = new FormData()
    data.append('scope', 'icdapi_access')
    data.append('grant_type', 'client_credentials')

    const authHeader = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`, 'binary').toString('base64')

    const tokenResponse = await axios({
      url: GET_TOKEN_URL,
      method: 'post',
      headers: {
        Authorization: `Basic ${authHeader}`,
        ...data.getHeaders(),
      },
      data,
    })

    const token = tokenResponse.data.access_token

    var data = new FormData()
    data.append('q', QUERY)
    data.append('highlightingEnabled', 'false')
    const response = await axios({
      url: WHO_URL + SEARCH_ILLNESS_ENDPOINT,
      method: 'post',
      headers: {
        'API-Version': 'v2',
        'Accept-Language': 'en',
        Authorization: `Bearer ${token}`,
        ...data.getHeaders(),
      },
      data,
    })

    return responseSuccess(res, {
      data: response?.data ?? null,
      status: COMMON.SUCCESS,
    })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, error)
  }
}

/**
 * Returns either list of Laboratories or Radiologies
 */

export const getExaminations = async (req, res) => {
  try {
    const { facility: HEALTHCARE_FACILITY_ID, category: CATEGORY_NAME, type_name, excludedDepartment } = req.body
    // const HEALTHCARE_FACILITY_ID = req.params.facility
    // const CATEGORY_NAME = req.params.category
    const TYPE_NAME = type_name || 'Examination'
    const dynamicQuery = excludedDepartment ? ` and d.name != '${excludedDepartment}' ` : ''

    const result = await connDb(
      `select * from department_item a
      inner join department_categories b
      on b.id = a.department_category_id
      inner join department_item_types c
      on c.id = a.department_item_types_id
      inner join departments d on a.department_id = d.id
        where
        a.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
        ${dynamicQuery}
         and c.name = :TYPE_NAME 
         and b.name = :CATEGORY_NAME`,
      [HEALTHCARE_FACILITY_ID, TYPE_NAME, CATEGORY_NAME],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const getDepartmentItems = async (req, res) => {
  try {
    const { facility, category, type } = req.params

    const result = await connDb(
      `select * from department_item a
      inner join department_categories b
      on b.id = a.department_category_id
      inner join department_item_types c
      on c.id = a.department_item_types_id
      inner join departments d on a.department_id = d.id
        where
        a.healthcare_facility_id = :facility and
        c.name = :type and
        b.name = :category`,
      [facility, category, type],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const getCategoryAndTypes = async (req, res) => {
  try {
    const { facility, name } = req.body

    const query = name
      ? `SELECT dc.*,d.NAME DEPARTMENT_NAME,di.NAME AS PROCEDURES,di.ID AS DEPARTMENT_ITEM_ID FROM department_categories dc
    LEFT JOIN DEPARTMENTS d ON d.ID = dc.DEPARTMENT_ID
    LEFT JOIN DEPARTMENT_ITEM di ON di.DEPARTMENT_CATEGORY_ID = dc.ID
    WHERE dc.HEALTHCARE_FACILITY_ID = :facility
    AND LOWER(dc.NAME) like LOWER('%${name}%')`
      : `SELECT dc.*,d.NAME AS DEPARTMENT_NAME FROM department_categories dc
    LEFT JOIN DEPARTMENTS d ON d.ID = dc.DEPARTMENT_ID
    WHERE dc.HEALTHCARE_FACILITY_ID = :facility`

    const result = await connDb(query, [facility])

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const getItemsByCategoryName = async (req, res) => {
  try {
    const { facility, name, excludedDepartment } = req.body

    const dynamicQuery = excludedDepartment ? ` and d.NAME != '${excludedDepartment}' ` : ''

    const query = `SELECT dit.*, dc.*, d.NAME DEPARTMENT_NAME, di.NAME AS PROCEDURES, di.ID AS DEPARTMENT_ITEM_ID FROM DEPARTMENT_ITEM_TYPES dit INNER JOIN DEPARTMENT_CATEGORIES dc ON dit.DEPARTMENT_CATEGORY_ID = dc.ID
      LEFT JOIN DEPARTMENTS d ON d.ID = dit.DEPARTMENT_ID
      LEFT JOIN DEPARTMENT_ITEM di ON dit.ID = di.DEPARTMENT_ITEM_TYPES_ID
      WHERE dc.HEALTHCARE_FACILITY_ID = :facility
      and d.NAME != 'Mortuary'
      ${dynamicQuery}
      AND LOWER(dc.NAME) like LOWER('%${name}%')`

    const result = await connDb(query, [facility])

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

/**
 * Returns list of medicines
 */

export const getMedicines = async (req, res) => {
  try {
    const HEALTHCARE_FACILITY_ID = req.params.facility
    const CATEGORY_NAME = 'Medicine'

    const result = await connDb(
      `SELECT DISTINCT a.*,b.*,ii.QUANTITY AS II_QUANTITY,ei.QUANTITY AS EI_QUANTITY from department_item a
      inner join department_categories b
      on b.id = a.department_category_id
      left join INTERNAL_INVENTORY ii
      ON ii.DEPARTMENT_ITEM_ID = a.ID
      left join EXTERNAL_INVENTORY ei
      ON ei.DEPARTMENT_ITEM_ID = a.ID
      where
      a.healthcare_facility_id = :HEALTHCARE_FACILITY_ID and
      b.name = :CATEGORY_NAME and
      a.STATUS = 'A'`,
      [HEALTHCARE_FACILITY_ID, CATEGORY_NAME],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const createBillingItem = async (req, res) => {
  try {
    const {
      VISIT_ID,
      QUANTITY,
      UNIT,
      ASSIGNED_TO_ID,
      TRANSACTION_ID,
      DEPARTMENT_ITEM_ID,
      IS_PAID,
      HEALTHCARE_FACILITY_ID,
      CREATED_BY_ID,
      REFERRED_BY_ID,
    } = req.body

    const result = await connDb(
      'INSERT INTO BILLABLE_ITEMS (VISIT_ID, QUANTITY, UNIT, ASSIGNED_TO_ID,  TRANSACTION_ID, DEPARTMENT_ITEM_ID, IS_PAID, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, REFERRED_BY_ID, DATE_ASSIGNED) VALUES (:VISIT_ID, :QUANTITY, :UNIT, :ASSIGNED_TO_ID, :TRANSACTION_ID, :DEPARTMENT_ITEM_ID, :IS_PAID, :HEALTHCARE_FACILITY_ID, :CREATED_BY_ID, :REFERRED_BY_ID, LOCALTIMESTAMP(2))',
      [
        VISIT_ID,
        QUANTITY,
        UNIT,
        ASSIGNED_TO_ID,
        TRANSACTION_ID,
        DEPARTMENT_ITEM_ID,
        IS_PAID,
        HEALTHCARE_FACILITY_ID,
        CREATED_BY_ID,
        REFERRED_BY_ID,
      ],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from BILLABLE_ITEMS where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const updateBillingItem = async (req, res) => {
  try {
    const {
      VISIT_ID,
      QUANTITY,
      UNIT,
      ASSIGNED_TO_ID,
      TRANSACTION_ID,
      DEPARTMENT_ITEM_ID,
      IS_PAID,
      HEALTHCARE_FACILITY_ID,
      CREATED_BY_ID,
      REFERRED_BY_ID,
      DISCOUNTED_AMOUNT,
      TOTAL_DISCOUNT_PERCENTAGE,
      STATUS,
      PAID_AMOUNT,
      DATE_PAID,
      ID,
    } = req.body

    const result = await connDb(
      `update billable_items set 
        VISIT_ID=:VISIT_ID,
        QUANTITY=:QUANTITY, 
        UNIT=:UNIT, 
        ASSIGNED_TO_ID=:ASSIGNED_TO_ID,  
        TRANSACTION_ID=:TRANSACTION_ID, 
        DEPARTMENT_ITEM_ID=:DEPARTMENT_ITEM_ID, 
        IS_PAID=:IS_PAID, 
        HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID, 
        CREATED_BY_ID=:CREATED_BY_ID, 
        REFERRED_BY_ID=:REFERRED_BY_ID,
        DISCOUNTED_AMOUNT=:DISCOUNTED_AMOUNT,
        TOTAL_DISCOUNT_PERCENTAGE=:TOTAL_DISCOUNT_PERCENTAGE,
        STATUS=:STATUS,
        PAID_AMOUNT=:PAID_AMOUNT,
        DATE_PAID=:DATE_PAID
        where ID=:ID`,
      [
        VISIT_ID,
        QUANTITY,
        UNIT,
        ASSIGNED_TO_ID,
        TRANSACTION_ID,
        DEPARTMENT_ITEM_ID,
        IS_PAID,
        HEALTHCARE_FACILITY_ID,
        CREATED_BY_ID,
        REFERRED_BY_ID,
        DISCOUNTED_AMOUNT,
        TOTAL_DISCOUNT_PERCENTAGE,
        STATUS,
        PAID_AMOUNT,
        DATE_PAID,
        ID,
      ],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from BILLABLE_ITEMS where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

// This function retrieves all rooms regardless if it's currently occupied or not.
export const getAvailableRooms = async (req, res) => {
  try {
    const HEALTHCARE_FACILITY_ID = req.params.facility
    const CATEGORY_NAME = 'Room Admission'

    // TODO: change this to category type filter

    // const result = await connDb(
    //   `select * from department_item a
    //     inner join department_categories b
    //     on b.id = a.department_category_id
    //     inner join department_item_types d
    //     on d.id = a.department_item_types_id
    //     left join (select *
    //           from billable_items z
    //           where date_assigned = (select max(date_assigned) as max_date
    //                                   from billable_items y
    //                                   where y.DEPARTMENT_ITEM_ID = z.DEPARTMENT_ITEM_ID
    //                                   group by DEPARTMENT_ITEM_ID)) c on a.id = c.DEPARTMENT_ITEM_ID
    //     where
    //     a.healthcare_facility_id = :HEALTHCARE_FACILITY_ID and
    //     b.name = :CATEGORY_NAME and
    //     (c.DATE_ASSIGNED is null OR (c.DATE_ASSIGNED is not null and c.DATE_UNASSIGNED is not null))`,

    const result = await connDb(
      `select * from department_item a
        inner join department_categories b
        on b.id = a.department_category_id
        inner join department_item_types d
        on d.id = a.department_item_types_id
        left join (select *
              from billable_items z 
              where date_assigned = (select max(date_assigned) as max_date 
                                      from billable_items y 
                                      where y.DEPARTMENT_ITEM_ID = z.DEPARTMENT_ITEM_ID 
                                      group by DEPARTMENT_ITEM_ID)) c on a.id = c.DEPARTMENT_ITEM_ID
        where
        a.healthcare_facility_id = :HEALTHCARE_FACILITY_ID and
        b.name = :CATEGORY_NAME`,
      [HEALTHCARE_FACILITY_ID, CATEGORY_NAME],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

/**
 *  This function retrieves all vacant rooms.
 *  @requestBody {number} facility - facility Id
 *  @return {array | null} - array of department_items with category of room or Room Admission
 *  and has a null value for date_assigned (meaning no assigned patient) billable_item connected to it.
 *
 * */
export const getVacantRooms = async (req, res) => {
  try {
    const HEALTHCARE_FACILITY_ID = req.params.facility

    const availableRoomsResult = await connDb(
      `SELECT DISTINCT r.*, d.NAME AS DEPARTMENT_NAME, rt.NAME AS ROOM_TYPE_NAME, rt.COLOR  FROM ROOMS r 
      INNER JOIN DEPARTMENTS d ON r.DEPARTMENT_ID = d.ID
      INNER JOIN ROOM_TYPES rt ON r.ROOM_TYPE_ID = rt.ID
      LEFT  JOIN (SELECT * FROM BILLABLE_ITEMS bi2 WHERE bi2.DATE_ASSIGNED = (SELECT MAX(bi3.DATE_ASSIGNED) AS max_date FROM BILLABLE_ITEMS bi3
      WHERE bi3.DEPARTMENT_ITEM_ID = bi2.DEPARTMENT_ITEM_ID GROUP BY DEPARTMENT_ITEM_ID)) bi ON r.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID 
      WHERE r.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      AND (bi.ID IS NULL OR (bi.ID IS NOT NULL AND bi.DATE_UNASSIGNED IS NOT NULL))`,
      [HEALTHCARE_FACILITY_ID],
    )

    const admittedRoomsResult = await connDb(
      `SELECT DISTINCT r.*, d.NAME AS DEPARTMENT_NAME, rt.NAME AS ROOM_TYPE_NAME, rt.COLOR, a3.DATE_ADMITTED,
    a3.NOTES AS ADMISSION_NOTES, p.FIRST_NAME, p.LAST_NAME, p.PHONE_NUMBER, v3.TAGS
    FROM ROOMS r INNER JOIN DEPARTMENTS d ON r.DEPARTMENT_ID = d.ID
      INNER JOIN ROOM_TYPES rt ON r.ROOM_TYPE_ID = rt.ID
    INNER JOIN (SELECT * FROM ADMISSION a WHERE a.DATE_ADMITTED = (SELECT MAX(a2.DATE_ADMITTED) AS max_date  FROM ADMISSION a2
      WHERE a2.ROOM_ADMITTED_ID = a.ROOM_ADMITTED_ID)) a3 
      ON r.DEPARTMENT_ITEM_ID = a3.ROOM_ADMITTED_ID
      INNER JOIN PATIENTS p ON p.ID = a3.PATIENT_ID
      INNER JOIN (SELECT * FROM VISITS v WHERE v.DATE_CREATED = (SELECT MAX(v2.DATE_CREATED) AS max_date FROM VISITS v2
      WHERE v.PATIENT_ID = v2.PATIENT_ID GROUP BY v2.PATIENT_ID)) v3 ON a3.VISIT_ID = v3.ID
      INNER JOIN (SELECT * FROM BILLABLE_ITEMS bi2 WHERE bi2.DATE_ASSIGNED = (SELECT MAX(bi3.DATE_ASSIGNED) AS max_date FROM BILLABLE_ITEMS bi3
      WHERE bi3.DEPARTMENT_ITEM_ID = bi2.DEPARTMENT_ITEM_ID GROUP BY DEPARTMENT_ITEM_ID)) bi ON r.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID
      WHERE r.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      AND bi.DATE_UNASSIGNED IS NULL`,
      [HEALTHCARE_FACILITY_ID],
    )

    if (availableRoomsResult?.rows && admittedRoomsResult.rows) {
      const availableRoomsData = availableRoomsResult.rows
      const admittedRoomsData = admittedRoomsResult.rows
      return responseSuccess(res, {
        data: { availableRoomsData, admittedRoomsData },
        status: COMMON.SUCCESS,
      })
    }
    return responseSuccess(res, {
      data: null,
      status: COMMON.SUCCESS,
    })
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const getCommonTable = async (req, res) => {
  const { id, page, rowsShown, searchTxt, tableName, tableSearchTxt } = req.body
  const createdBy = req.body.createdBy ? req.body.createdBy : 'CREATED_BY_ID'
  if (_.has(req.body, 'searchTxt')) {
    try {
      const result = await connDb(
        `SELECT * FROM ${tableName} WHERE ${createdBy}=:1
        AND LOWER(${tableSearchTxt}) LIKE LOWER(:2)`,
        [id, `%${searchTxt}%`],
      )
      if (result?.rows) {
        const count = result?.rows.length
        const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown)
        return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result)
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, err)
    }
  }

  try {
    const result = await connDb(`SELECT * FROM ${tableName} WHERE ${createdBy}=:1`, [id])
    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown)
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getCommonTableListWithId = async (req, res) => {
  const { healthcare_facilityId, page, rowsShown, searchTxt, tableName, tableSearchTxt, column_id, column_name } =
    req.body
  console.log({ reqBody: req.body })
  let query = ''
  let dependencies = []
  if (_.has(req.body, 'searchTxt')) {
    query = `SELECT * FROM ${tableName} WHERE HEALTHCARE_FACILITY_ID=:1
    AND ${column_name}=:2
    AND LOWER(${tableSearchTxt}) LIKE LOWER(:3)`
    dependencies = [healthcare_facilityId, column_id, `%${searchTxt}%`]
  } else {
    query = `SELECT * FROM ${tableName} WHERE HEALTHCARE_FACILITY_ID=:1 AND ${column_name}=:2`
    dependencies = [healthcare_facilityId, column_id]
  }
  try {
    const result = await connDb(query, dependencies)
    if (result?.rows) {
      const count = result?.rows.length
      const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown)
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, err)
  }
}

export const createTransactions = async (req, res) => {
  try {
    const { PATIENT_ID, AMOUNT, CREATED_BY_ID, DEPARTMENT_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED } = req.body

    const result = await connDb(
      'INSERT INTO TRANSACTIONS (PATIENT_ID, AMOUNT, CREATED_BY_ID, DEPARTMENT_ID,  HEALTHCARE_FACILITY_ID, DATE_CREATED) VALUES (:PATIENT_ID, :AMOUNT, :CREATED_BY_ID, :DEPARTMENT_ID, :HEALTHCARE_FACILITY_ID,LOCALTIMESTAMP(2))',
      [PATIENT_ID, AMOUNT, CREATED_BY_ID, DEPARTMENT_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from BILLABLE_ITEMS where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const updateTransactions = async (req, res) => {
  try {
    const { PATIENT_ID, AMOUNT, CREATED_BY_ID, DEPARTMENT_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED, ID } = req.body

    const result = await connDb(
      `UPDATE TRANSACTIONS SET
        PATIENT_ID=:PATIENT_ID, 
        AMOUNT=:AMOUNT, 
        CREATED_BY_ID=:CREATED_BY_ID, 
        DEPARTMENT_ID=:DEPARTMENT_ID, HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID, DATE_CREATED=:DATE_CREATED
        WHERE ID=:ID`,
      [PATIENT_ID, AMOUNT, CREATED_BY_ID, DEPARTMENT_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED, ID],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from BILLABLE_ITEMS where rowid=:id', [rowId])

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const incrementRoomsQuantityBy1 = async () => {
  try {
    const result = await connDb(
      `update billable_items 
        set quantity = extract(day from localtimestamp - date_assigned)
        where id in (select a.id from billable_items a 
        inner join department_item b 
        on a.department_item_id = b.id
        inner join department_item_types c
        on b.department_item_types_id = c.id
        where c.name = 'Room'
        and a.date_unassigned is null)`,
      [],
    )

    if (result?.rowsAffected) {
      console.log(`Updated ${result?.rowsAffected} rooms`)
    } else {
      console.log('No rooms were updated')
    }
  } catch (error) {
    console.log(error?.message)
  }
}

export const getDepartmentItemsByCategoryName = async (req, res) => {
  try {
    const { CATEGORY_NAME, HOSPITAL_FACILITY_ID } = req.body

    const result = await connDb(
      `select * from department_item a
      inner join department_categories c
      on a.department_category_id = c.id
      inner join departments b
      on a.department_id = b.id
      inner join department_item_types d
      on a.department_item_types_id = d.id
      where c.name = :CATEGORY_NAME
      and a.healthcare_facility_id = :HOSPITAL_FACILITY_ID`,
      [CATEGORY_NAME, HOSPITAL_FACILITY_ID],
    )

    if (result?.rows) {
      const data = result.rows

      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, 'Zero rows returned')
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const getPatientInsuranceDiscount = async (req, res) => {
  try {
    const PATIENT_ID = req.params.patient

    const result = await connDb(
      `select a.*, b.discount from patient_insurance a 
        inner join company_insurance_types b
        on a.cit_id = b.id
        where a.patient_id = :PATIENT_ID`,
      [PATIENT_ID],
    )

    if (result?.rows) {
      const data = result.rows

      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, 'Zero rows returned')
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

/**
 *
 * Usage:
 *  Parameters:
 *    PATIENT_ID = 185
 *    CAUSE_OF_DEATH = 'Dead on arrival'
 *    TIME_OF_DEATH = '01-JAN-2013 2:00:00'
 */
export const updatePatientTimeOfDeath = async (req, res) => {
  try {
    const { PATIENT_ID, CAUSE_OF_DEATH, TIME_OF_DEATH } = req.body

    const result = await connDb(
      `update patients 
        set
        time_of_death = :TIME_OF_DEATH,
        cause_of_death = :CAUSE_OF_DEATH
        where 
        id = :PATIENT_ID`,
      [TIME_OF_DEATH, CAUSE_OF_DEATH, PATIENT_ID],
    )

    if (result?.rows) {
      const data = result.rows

      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, 'Zero rows returned')
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, error?.message)
  }
}

export const getAllDoctors = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { HEALTHCARE_FACILITY_ID } = req.body
  console.log(HEALTHCARE_FACILITY_ID)
  try {
    const result = await connection.execute(
      `SELECT * FROM EMPLOYEES e INNER JOIN EMPLOYEE_ROLE er ON e.EMPLOYEE_ROLE_ID = er.ID WHERE LOWER(er.NAME) = 'doctor' and 
      e.HEALTHCARE_FACILITY_ID = :1`,
      [HEALTHCARE_FACILITY_ID],
    )

    const data = result.rows
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const createNewSession = async (req, res) => {
  const { CREATED_BY_ID, VISIT_ID, HEALTHCARE_FACILITY_ID, STATUS } = req.body

  try {
    const result = await connDb(
      `INSERT INTO SESSION_HISTORY (CREATED_BY_ID, VISIT_ID, HEALTHCARE_FACILITY_ID,  STATUS, DATE_CREATED) 
      VALUES(:CREATED_BY_ID, :VISIT_ID, :HEALTHCARE_FACILITY_ID, :STATUS, LOCALTIMESTAMP(2))`,
      [CREATED_BY_ID, VISIT_ID, HEALTHCARE_FACILITY_ID, STATUS],
    )

    if (result?.rowsAffected) {
      const newSessionResult = await connDb('select * from SESSION_HISTORY where rowid=:id', [result?.lastRowid])
      return responseSuccess(res, { data: newSessionResult?.rows, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const updateSession = async (req, res) => {
  const { STATUS, ID } = req.body

  try {
    const result = await connDb(
      'UPDATE SESSION_HISTORY sh SET sh.STATUS = :STATUS, sh.DATE_ENDED = LOCALTIMESTAMP(2) WHERE sh.ID = :ID',
      [STATUS, ID],
    )

    if (result?.rowsAffected) {
      const newSessionResult = await connDb('select * from SESSION_HISTORY where rowid=:id', [result?.lastRowid])
      return responseSuccess(res, { data: newSessionResult?.rows, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getLatestSession = async (req, res) => {
  const { CREATED_BY_ID, VISIT_ID } = req.body
  try {
    const result = await connDb(
      'SELECT * FROM SESSION_HISTORY sh WHERE sh.CREATED_BY_ID =:CREATED_BY_ID AND sh.VISIT_ID = :VISIT_ID AND sh.DATE_CREATED = (SELECT max(sh2.DATE_CREATED) AS MAX_DATE FROM SESSION_HISTORY sh2 where sh2.VISIT_ID  = sh.VISIT_ID GROUP BY sh2.VISIT_ID)',
      [CREATED_BY_ID, VISIT_ID],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, { data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const createTransactionHistoryData = async (req, res) => {
  const { MODULE_NAME, TYPE, DATA, ACTION_TYPE, SESSION_HISTORY_ID, HEALTHCARE_FACILITY_ID } = req.body

  try {
    const result = await connDb(
      `INSERT INTO TRANSACTION_HISTORY (MODULE_NAME, TYPE, DATA,  ACTION_TYPE, SESSION_HISTORY_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED) 
      VALUES(:MODULE_NAME, :TYPE, :DATA, :ACTION_TYPE, :SESSION_HISTORY_ID, :HEALTHCARE_FACILITY_ID, LOCALTIMESTAMP(2))`,
      [MODULE_NAME, TYPE, DATA, ACTION_TYPE, SESSION_HISTORY_ID, HEALTHCARE_FACILITY_ID],
    )

    if (result?.rowsAffected) {
      const newTransaction = await connDb('select * from TRANSACTION_HISTORY where rowid=:1', [result?.lastRowid])
      return responseSuccess(res, { data: newTransaction?.rows, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getTransactionHistoryData = async (req, res) => {
  const { patientId, healthCareFacilityId, page, rowsShown } = req.body
  try {
    const result = await connDb(
      `SELECT th.*, sh.*, v.*, e.FIRST_NAME AS PHYSICIAN_FIRST_NAME, e.LAST_NAME AS PHYSICIAN_LAST_NAME, e.IMAGE_URL,
      e.ID AS PHYSICIAN_ID FROM TRANSACTION_HISTORY th
      INNER JOIN SESSION_HISTORY sh ON th.SESSION_HISTORY_ID = sh.ID 
      INNER JOIN EMPLOYEES e ON sh.CREATED_BY_ID = e.ID INNER JOIN VISITS v ON sh.VISIT_ID = v.ID WHERE v.PATIENT_ID=:patientId AND 
     th.HEALTHCARE_FACILITY_ID= :healthCareFacilityId
      ORDER BY th.DATE_CREATED DESC`,
      [patientId, healthCareFacilityId],
    )

    if (result?.rows) {
      const count = result?.rows?.length
      const data = result?.rows?.slice(page * rowsShown, page * rowsShown + rowsShown)
      // const data = result.rows;
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getPharmacyTypes = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { HEALTHCARE_FACILITY_ID } = req.body
  try {
    const types = await connection.execute(
      `SELECT dit.* FROM DEPARTMENT_ITEM_TYPES dit
    LEFT JOIN DEPARTMENTS d ON d.ID = dit.DEPARTMENT_ID
    WHERE d.NAME = 'Pharmacy'
    AND dit.HEALTHCARE_FACILITY_ID = :1`,
      [HEALTHCARE_FACILITY_ID],
    )
    return responseSuccess(res, {
      data: types.rows,
      status: constants.loginStatus.success,
    })
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error + err)
  } finally {
    connection.close()
  }
}

export const createInventory = async (req, res) => {
  const data = req.body
  const {
    CREATED_BY_ID,
    HEALTHCARE_FACILITY_ID,
    GENERIC_NAME,
    BRAND_NAME,
    QUANTITY,
    THRESHOLD,
    BARCODE,
    BARCODE_IMAGE_URL,
    DIT_ID,
    INVENTORY_TYPE,
    STATUS,
  } = data

  const connection = await oracledb.getConnection('hrpool')

  try {
    const deptCategory = await connection.execute(
      `SELECT DISTINCT dc.NAME AS DEPARTMENT_CATEGORIES, dc.CREATED_BY_ID , dc.HEALTHCARE_FACILITY_ID ,
      dc.DEPARTMENT_ID,dc.ID AS DEPARTMENT_CATEGORY_ID,d.NAME AS DEPARTMENT_NAME
      FROM DEPARTMENT_CATEGORIES dc 
      LEFT JOIN DEPARTMENTS d ON d.ID = dc.DEPARTMENT_ID 
      WHERE dc.NAME = 'Medicine' AND dc.HEALTHCARE_FACILITY_ID = :1
      AND d.NAME = 'Pharmacy'`,
      [HEALTHCARE_FACILITY_ID],
    )

    const { DEPARTMENT_CATEGORY_ID, DEPARTMENT_ID } = deptCategory.rows[0]

    if (DEPARTMENT_CATEGORY_ID && DEPARTMENT_ID) {
      // CREATE
      const createDepartmentItem = await connection.execute(
        `INSERT INTO DEPARTMENT_ITEM (NAME,DESCRIPTION,DEPARTMENT_ID,
        CREATED_BY_ID,DEPARTMENT_CATEGORY_ID,DEPARTMENT_ITEM_TYPES_ID,HEALTHCARE_FACILITY_ID,INVENTORY_TYPE,STATUS,DATE_CREATED)
          VALUES (:1, :2, :3, :4, :5, :6, :7, :8, :9, LOCALTIMESTAMP(2))`,
        [
          BRAND_NAME,
          GENERIC_NAME,
          DEPARTMENT_ID,
          CREATED_BY_ID,
          DEPARTMENT_CATEGORY_ID,
          DIT_ID,
          HEALTHCARE_FACILITY_ID,
          INVENTORY_TYPE,
          STATUS,
        ],
      )
      const departmentItemData = await connection.execute('select * from DEPARTMENT_ITEM where rowid=:id', [
        createDepartmentItem.lastRowid,
      ])

      const DEPARTMENT_ITEM_ID = departmentItemData.rows[0].ID

      await connection.execute(
        `INSERT INTO ${INVENTORY_TYPE} (HEALTHCARE_FACILITY_ID,CREATED_BY_ID,GENERIC_NAME,DIT_ID,
        BRAND_NAME,QUANTITY,THRESHOLD,BARCODE,BARCODE_IMAGE_URL,DEPARTMENT_ITEM_ID,STATUS,DATE_CREATED)
          VALUES (:1, :2, :3, :4, :5, :6, :7, :8, :9, :10, :11, LOCALTIMESTAMP(2))`,
        [
          HEALTHCARE_FACILITY_ID,
          CREATED_BY_ID,
          GENERIC_NAME,
          DIT_ID,
          BRAND_NAME,
          QUANTITY,
          THRESHOLD,
          BARCODE,
          BARCODE_IMAGE_URL,
          DEPARTMENT_ITEM_ID,
          STATUS,
        ],
      )
    } else {
      return responseError(res, httpStatus.BAD_REQUEST, 'No pharmacy department or medicine category is created')
    }

    return responseSuccess(res, {
      status: constants.loginStatus.success,
    })
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error + err)
  } finally {
    connection.close()
  }
}

export const createIPNOTES = async (req, res) => {
  const { NOTES, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, VISIT_ID, SESSION_ID } = req.body

  try {
    const result = await connDb(
      `INSERT INTO IP_NOTES (NOTES, HEALTHCARE_FACILITY_ID, CREATED_BY_ID,  VISIT_ID, SESSION_ID, DATE_CREATED) 
      VALUES(:NOTES,:HEALTHCARE_FACILITY_ID,:CREATED_BY_ID,:VISIT_ID,:SESSION_ID,LOCALTIMESTAMP(2))`,
      [NOTES, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, VISIT_ID, SESSION_ID],
    )

    if (result?.rowsAffected) {
      const newNote = await connDb('select * from IP_NOTES where rowid=:1', [result?.lastRowid])
      return responseSuccess(res, { data: newNote?.rows, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getRecordsByVisitId = async (req, res) => {
  const { TABLE_NAME, HEALTHCARE_FACILITY_ID, VISIT_ID } = req.body
  try {
    const result = await connDb(
      `SELECT * FROM ${TABLE_NAME} tn WHERE tn.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID AND tn.VISIT_ID = :VISIT_ID`,
      [HEALTHCARE_FACILITY_ID, VISIT_ID],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, { data, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getDepartmentRooms = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, DEPARTMENT_NAME } = req.body
  try {
    const result = await connDb(
      `SELECT DISTINCT r.*, d.NAME AS DEPARTMENT_NAME, rt.NAME AS ROOM_TYPE_NAME FROM ROOMS r 
      INNER JOIN DEPARTMENTS d ON r.DEPARTMENT_ID = d.ID
      INNER JOIN ROOM_TYPES rt ON r.ROOM_TYPE_ID = rt.ID
      LEFT  JOIN (SELECT * FROM BILLABLE_ITEMS bi2 WHERE bi2.DATE_ASSIGNED = (SELECT MAX(bi3.DATE_ASSIGNED) AS max_date FROM BILLABLE_ITEMS bi3
      WHERE bi3.DEPARTMENT_ITEM_ID = bi2.DEPARTMENT_ITEM_ID GROUP BY DEPARTMENT_ITEM_ID)) bi ON r.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID 
      WHERE r.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      AND d.NAME = :DEPARTMENT_NAME
      AND (bi.ID IS NULL OR (bi.ID IS NOT NULL AND bi.DATE_UNASSIGNED IS NOT NULL))`,
      [HEALTHCARE_FACILITY_ID, DEPARTMENT_NAME],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getAssignedRoomBillableItems = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, PATIENT_ID } = req.body
  try {
    const result = await connDb(
      `SELECT bi.*, di.NAME AS DEPARTMENT_ITEM_NAME, dc.NAME AS DEPARTMENT_CATEGORY_NAME, d.NAME AS DEPARTMENT_NAME,
      d.ID AS DEPARTMENT_ID FROM BILLABLE_ITEMS bi INNER JOIN DEPARTMENT_ITEM di ON bi.DEPARTMENT_ITEM_ID = di.ID
      INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID
      INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID WHERE bi.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID AND bi.ASSIGNED_TO_ID = :PATIENT_ID
      AND (dc.NAME = 'Room Admission' OR dc.NAME = 'Room') AND bi.DATE_UNASSIGNED IS NULL ORDER BY bi.DATE_ASSIGNED DESC`,
      [HEALTHCARE_FACILITY_ID, PATIENT_ID],
    )

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const unAssignRoom = async (req, res) => {
  const { ID } = req.body

  try {
    const result = await connDb(
      'UPDATE BILLABLE_ITEMS bi SET bi.DATE_UNASSIGNED = LOCALTIMESTAMP(2) WHERE bi.ID = :ID',
      [ID],
    )

    if (result?.rowsAffected) {
      const newSessionResult = await connDb('select * from BILLABLE_ITEMS where rowid=:id', [result?.lastRowid])
      return responseSuccess(res, { data: newSessionResult?.rows, status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getDepartmentsWithRooms = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID } = req.body
  try {
    const result = await connDb(
      `SELECT DISTINCT d.NAME  FROM ROOMS r 
      INNER JOIN DEPARTMENTS d ON r.DEPARTMENT_ID = d.ID
      INNER JOIN ROOM_TYPES rt ON r.ROOM_TYPE_ID = rt.ID
      LEFT  JOIN (SELECT * FROM BILLABLE_ITEMS bi2 WHERE bi2.DATE_ASSIGNED = (SELECT MAX(bi3.DATE_ASSIGNED) AS max_date FROM BILLABLE_ITEMS bi3
      WHERE bi3.DEPARTMENT_ITEM_ID = bi2.DEPARTMENT_ITEM_ID GROUP BY DEPARTMENT_ITEM_ID)) bi ON r.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID 
      WHERE r.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      AND (bi.ID IS NULL OR (bi.ID IS NOT NULL AND bi.DATE_UNASSIGNED IS NOT NULL))`,
      [HEALTHCARE_FACILITY_ID],
    )
    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getOccupiedRoom = async (req, res) => {
  const { PATIENT_ID, DEPARTMENT_ITEM_ID } = req.body

  try {
    const result = await connDb(
      'SELECT bi.*, r.ROOM_NAME AS ROOM_NAME, r.BED_NAME AS BED_NAME FROM BILLABLE_ITEMS bi INNER JOIN ROOMS r ON bi.DEPARTMENT_ITEM_ID = r.DEPARTMENT_ITEM_ID  WHERE bi.ASSIGNED_TO_ID = :PATIENT_ID AND bi.DEPARTMENT_ITEM_ID = :DEPARTMENT_ITEM_ID AND bi.DATE_UNASSIGNED IS NULL',
      [PATIENT_ID, DEPARTMENT_ITEM_ID],
    )
    if (result.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getLatestAssignment = async (req, res) => {
  const { VISIT_ID } = req.body

  try {
    const result = await connDb(
      'SELECT * FROM ASSIGNMENTS a WHERE a.VISIT_ID = :VISIT_ID AND a.DATE_CREATED = (SELECT MAX(a2.DATE_CREATED) AS max_date FROM ASSIGNMENTS a2 WHERE a.VISIT_ID = a2.VISIT_ID GROUP BY VISIT_ID)',
      [VISIT_ID],
    )
    if (result.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getHealthCareFacilityPatients = async (req, res) => {
  const { FACILITY_ID } = req.body

  try {
    const result = await connDb('SELECT * FROM PATIENTS p WHERE p.HEALTHCARE_FACILITY_ID = :1', [FACILITY_ID])
    if (result.rows) {
      const length = result.rows.length
      return responseSuccess(res, {
        length,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const updateAdmittedRoom = async (req, res) => {
  const { PATIENT_ID, ROOM_ID } = req.body

  try {
    const lastAdmission = await connDb(
      `SELECT * FROM ADMISSION a WHERE a.PATIENT_ID = :1 AND a.DATE_ADMITTED = (SELECT Max(a2.DATE_ADMITTED) FROM ADMISSION a2 
    WHERE a.PATIENT_ID = a2.PATIENT_ID GROUP BY PATIENT_ID)`,
      [PATIENT_ID],
    )
    const ADMISSION_ID = lastAdmission?.rows[0]?.ID

    const result = await connDb('update ADMISSION set ROOM_ADMITTED_ID=:ROOM_ADMITTED_ID, DATE_ADMITTED=LOCALTIMESTAMP(2) where ID=:ADMISSION_ID ', [
      ROOM_ID,
      ADMISSION_ID,
    ])
    if (result?.rowsAffected) {
      const length = result.rows.length
      return responseSuccess(res, {
        length,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({ error })
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}
