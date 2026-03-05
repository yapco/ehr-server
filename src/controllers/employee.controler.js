import { generate } from 'generate-password'
import httpStatus from 'http-status'
import oracledb from 'oracledb'
import bcrypt from 'bcryptjs'

import _ from 'lodash'
import { connDb } from '../../services/db.js'
import constants, { APPOINTMENT_STATUS, COMMON } from '../constants/constants.js'
import messages from '../constants/messages.js'
import { responseError, responseSuccess } from '../helpers/response.js'
import { customExpirationToken } from '../lib/passports.js'
import { sendForgotPasswordEmployeeCredentials } from '../repository/ha.repositories.js'

export const getLaboratories = async (req, res) => {
  const { hospitalFacilityId, category } = req.body

  const result = await connDb(
    `select ls.ID, ls.STATUS, ls.DATE_CREATED, ls.CREATED_BY_ID, ls.LABORATORY_REQUEST_ID, l.ID, l.NAME, l.DATE_CREATED,
    l.COMMENTS, l.VISIT_ID, l.CREATED_BY_ID, l.HOSPITAL_FACILITY_ID, l.REQUEST_ID, l.PATIENT_ID, l.CATEGORY,  e.ID,
    e.FIRST_NAME, e.LAST_NAME,e.PREFIX, e.IMAGE_URL, e.PHONE_NUMBER, e.LOCATION, e.ASSIGNMENT_ADDITIONAL_DETAILS,
    e.AUTH_ID, e.DEPARTMENT_ID,e.EMPLOYEE_ROLE_ID, e.EMAIL, e.GENDER, e.ADDITIONAL_DETAILS, p.ID, p.FIRST_NAME, p.LAST_NAME,p.BIRTH_DATE, 
    p.GENDER, p.CITY, p.COUNTRY,p.IMAGE_URL, p.CREATED_BY_ID,p.PATIENT_ID, p.OCCUPATION, p.EMERGENCY_CONTACT_PERSON,
    p.EMERGENCY_CONTACT_NUMBER, p.PHONE_NUMBER, p.AGE, p.BIRTH_PLACE, p.ADDRESS, p.IS_LOCAL, p.HEALTHCARE_FACILITY_ID, er.ID, 
    er.NAME, er.DETAILS, er.HEALTHCARE_FACILITY_ID, bi.ID AS PAYMENT_ID, bi.IS_PAID, vi.TAGS, vi.PVT
    from laboratory_status ls
          INNER JOIN laboratories l ON ls.LABORATORY_REQUEST_ID = l.ID
          INNER JOIN employees e ON ls.CREATED_BY_ID = e.ID
          INNER JOIN patients p ON l.PATIENT_ID = p.ID
          INNER JOIN employee_role er ON e.EMPLOYEE_ROLE_ID = er.ID
          INNER JOIN billable_items bi ON l.BILLABLE_ITEM_ID = bi.ID
          INNER JOIN VISITS vi ON vi.ID = l.VISIT_ID 
          WHERE l.HOSPITAL_FACILITY_ID=:1 AND l.CATEGORY=:2 AND vi.STATUS = 'OPEN'
      ORDER BY ls.DATE_CREATED DESC`,
    [hospitalFacilityId, category],
  )

  const resultDiagnosis = await connDb(
    `select treatments.treatment as Treatment,diagnosis.diagnosis as Diagnosis,
      diagnosis.visit_id as Visit_ID,treatments.ID as Treatment_ID 
      from laboratories
      INNER JOIN diagnosis ON laboratories.VISIT_ID = diagnosis.VISIT_ID
      INNER JOIN treatments ON laboratories.VISIT_ID = treatments.VISIT_ID
      INNER JOIN visits vi ON laboratories.VISIT_ID = vi.ID
      where laboratories.HOSPITAL_FACILITY_ID=:1 AND laboratories.CATEGORY=:2 and vi.STATUS = 'OPEN' `,
    [hospitalFacilityId, category],
  )

  if (result?.rows) {
    const data = result.rows
    const dataDiagnosis = resultDiagnosis.rows
    return responseSuccess(res, {
      data,
      dataDiagnosis,
      status: COMMON.SUCCESS,
    })
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error)
}

export const getLabAttachments = async (req, res) => {
  const { LABORATORY_REQUEST_ID } = req.body
  try {
    const result = await connDb(
      'SELECT * FROM LABORATORY_ATTACHMENTS la WHERE la.LABORATORY_REQUEST_ID = :LABORATORY_REQUEST_ID',
      [LABORATORY_REQUEST_ID],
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

export const createLaboratoryStatus = async (req, res) => {
  const { STATUS, CREATED_BY_ID, LABORATORY_REQUEST_ID, NOTES, TAB } = req.body
  try {
    if (TAB === 'result_review') {
      await connDb('update laboratories SET COMMENTS=:1 WHERE ID=:2', [NOTES, LABORATORY_REQUEST_ID])
    }

    const result = await connDb(
      'insert into laboratory_status (STATUS,CREATED_BY_ID,LABORATORY_REQUEST_ID,DATE_CREATED) VALUES(:1,:2,:3,LOCALTIMESTAMP(2))',
      [STATUS, CREATED_BY_ID, LABORATORY_REQUEST_ID],
    )

    if (result?.rowsAffected) {
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const createLaboratoryAttachment = async (req, res) => {
  const { FILE_URL, CREATED_BY_ID, LABORATORY_REQUEST_ID } = req.body
  try {
    const result = await connDb(
      'insert into laboratory_attachments (FILE_URL,CREATED_BY_ID,LABORATORY_REQUEST_ID,DATE_CREATED) VALUES(:1,:2,:3,LOCALTIMESTAMP(2))',
      [FILE_URL, CREATED_BY_ID, LABORATORY_REQUEST_ID],
    )

    if (result?.rowsAffected) {
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getCompletedLaboratories = async (req, res) => {
  const { VISIT_ID } = req.body
  const result = await connDb(
    `select b.ID, b.CATEGORY, b.NAME, b.REQUEST_ID, c.FILE_URL, b.COMMENTS 
    from laboratory_status a 
    inner join laboratories b on a.laboratory_request_id = b.id
    inner join laboratory_attachments c on c.laboratory_request_id = b.id
    where b.visit_id = :v1
    and a.status = 'completed'`,
    [VISIT_ID],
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

export const createPricingData = async (req, res) => {
  const { DISCOUNTED_PRICE, CATEGORY, TYPE, ITEM_CODE, DESCRIPTION, PRICE, CREATED_BY_ID, HEALTHCARE_FACILITY_ID } = req.body

  try {
    const result = await connDb(
      'insert into pricing (DISCOUNTED_PRICE, CATEGORY, TYPE, ITEM_CODE, DESCRIPTION, PRICE, CREATED_BY_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED) VALUES(:1,:2,:3,:4,:5,:6,:7,:8,LOCALTIMESTAMP(2))',
      [DISCOUNTED_PRICE, CATEGORY, TYPE, ITEM_CODE, DESCRIPTION, PRICE, CREATED_BY_ID, HEALTHCARE_FACILITY_ID],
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
    return responseError(res, httpStatus.BAD_REQUEST, err?.message ?? messages.generalMessage.Error)
  }
}

export const createPaymentsData = async (req, res) => {
  const {
    TRANSACTION_ID,
    ITEM_CODE,
    CATEGORY,
    DESCRIPTION,
    AMOUNT,
    IS_PAID,
    CREATED_BY_ID,
    HEALTHCARE_FACILITY_ID,
    PATIENT_ID,
    VISIT_ID,
    REFERENCE_ID,
  } = req.body

  try {
    const result = await connDb(
      'insert into payments (TRANSACTION_ID, ITEM_CODE, CATEGORY, DESCRIPTION, AMOUNT, IS_PAID, CREATED_BY_ID, HEALTHCARE_FACILITY_ID, PATIENT_ID, VISIT_ID, REFERENCE_ID, DATE_CREATED) VALUES(:1,:2,:3,:4,:5,:6,:7,:8,:9,:10,:11,LOCALTIMESTAMP(2))',
      [
        TRANSACTION_ID,
        ITEM_CODE,
        CATEGORY,
        DESCRIPTION,
        AMOUNT,
        IS_PAID,
        CREATED_BY_ID,
        HEALTHCARE_FACILITY_ID,
        PATIENT_ID,
        VISIT_ID,
        REFERENCE_ID,
      ],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from payments where rowid=:id', [rowId])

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

export const getForPayments = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID } = req.body

  try {
    const result = await connDb(
      `select 
      a.DATE_ASSIGNED as PAYMENT_DATE_CREATED, 
      a.IS_PAID,
      a.DISCOUNTED_AMOUNT,
      a.INSURANCE_DISCOUNT_PERCENTAGE,
      a.TOTAL_DISCOUNT_PERCENTAGE,
      a.PAID_AMOUNT,
      a.DATE_PAID,
      f.NAME as CATEGORY, 
      c.NAME as DESCRIPTION,
      a.ID as PAYMENT_ID,
      a.VISIT_ID,
      a.QUANTITY, 
      b.FIRST_NAME as P_FIRST_NAME, 
      b.LAST_NAME as P_LAST_NAME, 
      b.IMAGE_URL as P_IMAGE_URL, 
      b.BIRTH_DATE as P_BIRTH_DATE, 
      b.GENDER as P_GENDER, 
      b.PHONE_NUMBER as P_PHONE_NUMBER, 
      b.CITY as P_CITY, 
      b.COUNTRY as P_COUNTRY, 
      b.ID AS P_ID, 
      b.PATIENT_ID AS P_PATIENT_ID,
      c.LOCAL_PRICE AS PRICE,
      c.FOREIGN_PRICE,
      c.ID as PRICING_ID, 
      ass3.ID AS ASSIGNMENT_ID,
      ass3.DATE_CREATED AS ASSIGNMENT_DATE,
      ass3.STATUS AS ASSIGNMENT_STATUS,
      e.FIRST_NAME as D_FIRST_NAME, 
      e.LAST_NAME as D_LAST_NAME, 
      e.IMAGE_URL as D_IMAGE_URL,
      d.TAGS
    from billable_items a 
    inner join patients b on a.assigned_to_id = b.id
    inner join (SELECT * FROM VISITS v WHERE v.DATE_CREATED = (SELECT MAX(v2.DATE_CREATED) AS max_date FROM VISITS v2
    WHERE v.PATIENT_ID = v2.PATIENT_ID GROUP BY v2.PATIENT_ID)) d ON a.VISIT_ID = d.ID
    inner join department_item c on a.department_item_id = c.id
    inner join (select *
      from assignments ass1
      where date_created = (select max(date_created) as max_date 
                              from assignments ass2
                              where ass1.visit_id = ass2.visit_id 
                              group by visit_id)) ass3 ON d.ID = ass3.VISIT_ID
    inner join employees e on a.created_by_id = e.id
    inner join department_categories f on c.department_category_id = f.id
    where b.healthcare_facility_id = :HEALTHCARE_FACILITY_ID`,
      [HEALTHCARE_FACILITY_ID],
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
export const getBillableItemsByVisitId = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, ASSIGNED_TO_ID, VISIT_ID } = req.body
  try {
    const result = await connDb(
      `SELECT * FROM BILLABLE_ITEMS bi
      WHERE bi.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      AND bi.ASSIGNED_TO_ID = :ASSIGNED_TO_ID AND bi.VISIT_ID = :VISIT_ID`,
      [HEALTHCARE_FACILITY_ID, ASSIGNED_TO_ID, VISIT_ID],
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

export const getBillableItemsByCategory = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, DEPARTMENT_CATEGORY, DEPARTMENT_TYPE, VISIT_ID } = req.body

  try {
    const result = await connDb(
      `select 
      a.DATE_ASSIGNED as PAYMENT_DATE_CREATED, 
      a.ID,
      a.IS_PAID,
      a.STATUS,
      f.NAME as CATEGORY, 
      c.NAME as DESCRIPTION,
      a.ID as PAYMENT_ID, 
      b.ID AS P_ID, 
      b.PATIENT_ID AS P_PATIENT_ID,
      c.LOCAL_PRICE AS PRICE,
      c.FOREIGN_PRICE,
      c.ID as PRICING_ID, 
      dp.NAME AS PRICING_DEPARTMENT,
      dit.NAME AS TYPE_NAME,
      d.ID AS VISIT_ID,
      d.TAGS
    from billable_items a 
    inner join patients b on a.assigned_to_id = b.id
    inner join department_item c on a.department_item_id = c.id
    inner join departments dp on c.department_id = dp.ID
    inner join visits d on a.visit_id = d.id
    inner join department_categories f on c.department_category_id = f.id
    inner join department_item_types dit on c.DEPARTMENT_ITEM_TYPES_ID = dit.ID
      where b.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
      and f.NAME = :DEPARTMENT_CATEGORY
      and dit.NAME = :DEPARTMENT_TYPE
      and d.ID= :VISIT_ID`,
      [HEALTHCARE_FACILITY_ID, DEPARTMENT_CATEGORY, DEPARTMENT_TYPE, VISIT_ID],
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

export const getBillableItemsByDepartment = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, DEPARTMENT_NAME, CATEGORY_NAME, VISIT_ID } = req.body

  try {
    const result = await connDb(
      `select 
      a.DATE_ASSIGNED as PAYMENT_DATE_CREATED, 
      a.IS_PAID,
      a.STATUS,
      f.NAME as CATEGORY,
      f.ID AS CATEGORY_ID,
      c.NAME as DESCRIPTION,
      a.ID as PAYMENT_ID, 
      b.ID AS P_ID, 
      b.PATIENT_ID AS P_PATIENT_ID,
      c.LOCAL_PRICE AS PRICE,
      c.FOREIGN_PRICE,
      c.ID as PRICING_ID, 
      dp.ID AS DEPARTMENT_ID,
      dp.NAME AS PRICING_DEPARTMENT,
      dit.NAME AS TYPE_NAME,
      dit.ID AS DEPARTMENT_TYPE_ID,
      d.ID AS VISIT_ID,
      d.TAGS
    from billable_items a 
    inner join patients b on a.assigned_to_id = b.id
    inner join visits d on a.visit_id = d.id
    inner join department_item c on a.department_item_id = c.id
    inner join department_item_types dit on c.DEPARTMENT_ITEM_TYPES_ID = dit.ID
    inner join department_categories f on c.department_category_id = f.id
    inner join departments dp on c.department_id = dp.ID
      where b.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
      and dP.NAME = :DEPARTMENT_NAME
      and f.NAME = :CATEGORY_NAME
      and d.ID= :VISIT_ID`,
      [HEALTHCARE_FACILITY_ID, DEPARTMENT_NAME, CATEGORY_NAME, VISIT_ID],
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

/**
 * @param {string} HEALTHCARE_FACILITY_ID
 * @param {string } ASSIGNMENT_STATUS (optional)
 * @returns joined tables of
 *          1) visits
 *          2) patients
 *          3) assignment (latest assignment data for that visit)
 */
export const getPatientCurrentData = async (req, res) => {
  try {
    console.log('getPatientCurrentData', req.body)
    const { HEALTHCARE_FACILITY_ID, ASSIGNMENT_STATUS } = req.body

    let result

    if (ASSIGNMENT_STATUS) {
      result = await connDb(
        `select * 
        from visits d
        inner join (select *
              from assignments a 
              where date_created = (select max(date_created) as max_date 
                                      from assignments b 
                                      where a.visit_id = b.visit_id 
                                      group by visit_id)) c on d.id = c.visit_id
        inner join patients e on e.id = d.patient_id
        where c.status = :ASSIGNMENT_STATUS
        and e.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
        order by c.date_created`,
        [ASSIGNMENT_STATUS, HEALTHCARE_FACILITY_ID],
      )
    } else {
      result = await connDb(
        `select * 
        from visits d
        inner join (select *
              from assignments a 
              where date_created = (select max(date_created) as max_date 
                                      from assignments b 
                                      where a.visit_id = b.visit_id 
                                      group by visit_id)) c on d.id = c.visit_id
        inner join patients e on e.id = d.patient_id
        where e.healthcare_facility_id = :HEALTHCARE_FACILITY_ID`,
        [HEALTHCARE_FACILITY_ID],
      )
    }

    if (result?.rows) {
      const data = result.rows
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

/**
 * @param {string} HEALTHCARE_FACILITY_ID
 * @returns joined tables of
 *          1) admission
 *          2) visits
 *          3) patients
 *          4) assignment (latest assignment data for that visit)
 */
export const getPatientsForAdmission = async (req, res) => {
  try {
    console.log('getPatientsForAdmission', req.body)
    const { HEALTHCARE_FACILITY_ID } = req.body

    const result = await connDb(
      `select * from admission a
        inner join visits b on a.visit_id = b.id
        inner join patients c on b.patient_id = c.id
        inner join (select *
                      from assignments z 
                      where date_created = (select max(date_created) as max_date 
                                              from assignments y 
                                              where y.visit_id = z.visit_id 
                                              group by visit_id)) d on b.id = d.visit_id
        where a.status = 'For admission'
        and c.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
        order by a.date_requested`,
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
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const getAdmittedPatients = async (req, res) => {
  try {
    console.log('getAdmittedPatients', req.body)
    const { HEALTHCARE_FACILITY_ID } = req.body

    // `select * from admission a
    //   inner join visits b on a.visit_id = b.id
    //   inner join patients c on b.patient_id = c.id
    //   inner join (select *
    //                 from assignments z
    //                 where date_created = (select max(date_created) as max_date
    //                                         from assignments y
    //                                         where y.visit_id = z.visit_id
    //                                         group by visit_id)) d on b.id = d.visit_id
    //   where a.status = 'Admitted'
    //   and d.status = 'ADMITTED'
    //   and c.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
    //   order by a.date_requested`,

    const result = await connDb(
      `select * from admission a
      inner join  (SELECT * FROM VISITS v WHERE v.DATE_CREATED =
      (SELECT max(v2.DATE_CREATED) AS max_date FROM VISITS v2 WHERE v.PATIENT_ID = v2.PATIENT_ID GROUP BY PATIENT_ID))
      b on a.visit_id = b.id
      inner join patients c on b.patient_id = c.id
      inner join (select *
                    from assignments z 
                    where date_created = (select max(date_created) as max_date 
                                            from assignments y 
                                            where y.visit_id = z.visit_id 
                                            group by visit_id)) d on b.id = d.visit_id
      where a.status = 'Admitted'
      and d.status = 'ADMITTED'
      and c.healthcare_facility_id = :HEALTHCARE_FACILITY_ID
      order by a.date_requested`,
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
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const createNewVisitLog = async (req, res) => {
  const { ADMISSION_ID, CREATED_BY_ID, NOTES } = req.body

  try {
    const result = await connDb(
      `insert into visit_logs (ADMISSION_ID, CREATED_BY_ID, NOTES, DATE_CREATED) 
      values (:v1, :v2, :v3, LOCALTIMESTAMP(2))`,
      [ADMISSION_ID, CREATED_BY_ID, NOTES],
    )

    if (result?.rowsAffected) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from visit_logs where rowid=:id', [rowId])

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

export const getAdmissionVisitLogs = async (req, res) => {
  try {
    console.log('getAdmissionVisitLogs', req.body)
    const { ADMISSION_ID } = req.body

    const result = await connDb(
      `select b.first_name, b.last_name, b.IMAGE_URL, a.* from visit_logs a
      inner join employees b on a.created_by_id = b.id
      where a.admission_id = :ADMISSION_ID
      order by a.date_created`,
      [ADMISSION_ID],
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
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const markAsPaidAllPayments = async (req, res) => {
  const { PATIENT_ID } = req.body
  req.setTimeout(60000)

  console.log('markAsPaidAllPayments', req.body)

  try {
    const result = await connDb('update payments set IS_PAID=1 where PATIENT_ID=:PATIENT_ID and IS_PAID=0', [
      PATIENT_ID,
    ])

    if (result?.rowsAffected) {
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const updateAllPayments = async (req, res) => {
  const { ID } = req.body
  req.setTimeout(60000)

  console.log('markAsPaidAllPayments', req.body)

  try {
    const result = await connDb(
      `
    update payments
    set IS_PAID=1
    where ID=:ID`,
      [ID],
    )

    if (result?.rowsAffected) {
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (err) {
    console.log(err)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

/**
 * markPaymentAsPaid - updates a single payment data
 */

export const markPaymentAsPaid = async (req, res) => {
  console.log('markPaymentAsPaid', req.body)

  const { IS_PAID, TRANSACTION_ID, MODIFIED_BY_ID, ID } = req.body

  try {
    const result = await connDb(
      'UPDATE payments SET is_paid = :1, transaction_id = :2, modified_by_id = :3, date_modified = LOCALTIMESTAMP(2) WHERE id = :4',
      [IS_PAID, TRANSACTION_ID, MODIFIED_BY_ID, ID],
    )

    console.log('result', { result })

    if (result?.rowsAffected && result?.rowsAffected > 0) {
      const rowId = result.lastRowid

      const result2 = await connDb('select * from payments where rowid=:id', [rowId])

      console.log('result2', { result2 })

      if (result2?.rows) {
        const data = result2.rows

        return responseSuccess(res, {
          data,
          status: COMMON.SUCCESS,
        })
      }
      return responseError(res, httpStatus.BAD_REQUEST, 'no rows returned by select query')
    }
    return responseError(res, httpStatus.BAD_REQUEST, 'no rows affected of sql update')
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, err?.message)
  }
}

export const setEmployeeNotificationStatus = async (req, res) => {
  const data = req.body
  const newBinds = Object.values(data)
  try {
    const result = await connDb(
      'insert into STATUS_NOTIFICATION (EMPLOYEE_ID,EMPLOYEE_ROLE_ID,STATUS,DATE_CREATED) VALUES(:1,:2,:3,LOCALTIMESTAMP(2))',
      newBinds,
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

export const checkEmployeeNotificationStatus = async (req, res) => {
  const data = req.body
  const newBinds = Object.values(data)
  try {
    if (data.EMPLOYEE_ID) {
      const result = await connDb(
        'select * from(select * FROM STATUS_NOTIFICATION WHERE EMPLOYEE_ID=:1 ORDER BY DATE_CREATED DESC) where rownum = 1',
        newBinds,
      )
      if (result?.rows) {
        const data = result.rows
        return responseSuccess(res, { data, status: COMMON.SUCCESS })
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const checkDoctorsNotificationStatus = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')

  try {
    const result = await connection.execute(
      `SELECT DISTINCT e.ID, st.ID AS STATUS_NOTIFICATION_ID,e.FIRST_NAME,e.LAST_NAME,e.EMAIL,e.PREFIX,e.IMAGE_URL,
      e.PHONE_NUMBER,e.LOCATION,e.HEALTHCARE_FACILITY_ID,e.DEPARTMENT_ID,e.GENDER,e.AUTH_ID,st.STATUS
      FROM EMPLOYEES e
      INNER JOIN (SELECT ID,EMPLOYEE_ROLE_ID,EMPLOYEE_ID,DATE_CREATED,STATUS FROM STATUS_NOTIFICATION) st
      ON e.ID = st.EMPLOYEE_ID
      WHERE st.EMPLOYEE_ROLE_ID = 1
      AND st.DATE_CREATED  >= sysdate -1 
      AND st.STATUS = 'online' OR st.STATUS = 'away'
      AND  e.ID = (SELECT max(ID) FROM EMPLOYEES)
      ORDER BY STATUS_NOTIFICATION_ID DESC`,
      [],
    )

    const data = result.rows.reduce((p, n) => {
      const findIndex = p.findIndex((item) => item.ID === n.ID)
      // push only if ID is not exist on this array
      // were using desc so the latest is at the top
      if (findIndex === -1) {
        p.push(n)
      }
      return p
    }, [])

    return responseSuccess(res, { data, status: COMMON.SUCCESS })
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } finally {
    connection.close()
  }
}

export const refreshToken = async (req, res) => {
  const data = req.body
  try {
    // const expiration = await getJwtTimeOut(user)
    const token = await customExpirationToken(data, data.expiration)

    return responseSuccess(res, {
      token,
      status: constants.loginStatus.success,
    })
  } catch (err) {
    console.log('ERROR: ', err)
    return responseError(res, err)
  }
}

export const mortuaryPatientList = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const data = req.body
  try {
    const result = await connection.execute(
      `SELECT a.ID AS ASSIGNMENT_ID, a.STATUS, a.IS_LATEST_DATA, a.DATE_CREATED,a.ASSIGNED_TO_ID, a.VISIT_ID,a.CREATED_BY_ID,
      p.FIRST_NAME, p.LAST_NAME, p.BIRTH_DATE,p.GENDER, p.CITY,p.COUNTRY,p.IMAGE_URL, p.ID AS PATIENT_ID,
      p.PATIENT_ID as PATIENT_ID_NAME, p.OCCUPATION, p.TIME_OF_DEATH, p.CAUSE_OF_DEATH,
      p.EMERGENCY_CONTACT_PERSON, p.EMERGENCY_CONTACT_NUMBER,
      p.PHONE_NUMBER, p.HEALTHCARE_FACILITY_ID,p.AGE, p.BIRTH_DATE,p.ADDRESS, p.IS_LOCAL,
      pi.TYPE AS INSURANCE_TYPE,dc.NAME AS CATEGORY, di.NAME AS DESCRIPTION, dit.ID AS DEPARTMENT_TYPE_ID,
      dit.NAME AS DEPARTMENT_TYPE_NAME, pi.COMPANY_NAME AS INSURANCE_COMPANY_NAME,
      pi.INSURANCE_TYPE AS INSURANCE_TYPE, pi.ACCOUNT_NUMBER AS INSURANCE_ACCOUNT_NUMBER,
      pi.CATEGORY AS INSURANCE_CATEGORY, pi.DEPENDENT AS INSURANCE_DEPENDENT,v.TAGS, dp.NAME AS D_NAME
      FROM PATIENTS p
      INNER JOIN (SELECT * FROM VISITS v1 WHERE v1.DATE_CREATED = (SELECT MAX(v2.DATE_CREATED) AS max_date FROM VISITS v2
      WHERE v1.PATIENT_ID = v2.PATIENT_ID GROUP BY PATIENT_ID)) v on p.ID  = v.PATIENT_ID  
      LEFT JOIN PATIENT_INSURANCE pi ON pi.PATIENT_ID = p.ID
      INNER JOIN  (select *
        from assignments ass1
        where date_created = (select max(date_created) as max_date 
                                from assignments ass2
                                where ass1.visit_id = ass2.visit_id 
                                group by visit_id)) a ON v.ID = a.VISIT_ID
      LEFT JOIN BILLABLE_ITEMS bi ON bi.VISIT_ID  = v.ID
      LEFT JOIN DEPARTMENT_ITEM di ON di.ID = bi.DEPARTMENT_ITEM_ID
      LEFT JOIN DEPARTMENT_ITEM_TYPES dit ON di.DEPARTMENT_ITEM_TYPES_ID = dit.ID
      LEFT JOIN DEPARTMENT_CATEGORIES dc ON  dc.ID = di.DEPARTMENT_CATEGORY_ID
      LEFT JOIN DEPARTMENTS dp ON di.DEPARTMENT_ID = dp.ID
      WHERE p.HEALTHCARE_FACILITY_ID = :1
      AND a.DATE_CREATED = (select max(y.date_created) as max_date from assignments y where y.visit_id = a.visit_id 
      group by y.visit_id)
      AND a.STATUS = 'FOR_MORTUARY'
      ORDER BY a.DATE_CREATED DESC`,
      [data.HEALTHCARE_FACILITY_ID],
    )

    return responseSuccess(res, { data: result?.rows, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getMortuaryLogs = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { PATIENT_ID, HEALTHCARE_FACILITY_ID } = req.body
  try {
    const result = await connection.execute(
      `SELECT ml.*, e.FIRST_NAME, e.LAST_NAME, e.IMAGE_URL FROM MORTUARY_LOGS ml INNER JOIN EMPLOYEES e 
      ON ml.CREATED_BY_ID = e.ID 
      WHERE ml.PATIENT_ID = :PATIENT_ID 
      AND ml.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      ORDER BY ml.DATE_CREATED DESC`,
      [PATIENT_ID, HEALTHCARE_FACILITY_ID],
    )

    return responseSuccess(res, { data: result?.rows, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const setMortuaryLogs = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const data = req.body
  const bind = Object.values(data)
  try {
    await connection.execute(
      `INSERT INTO MORTUARY_LOGS (PATIENT_ID,NOTES,CREATED_BY_ID,HEALTHCARE_FACILITY_ID,DATE_CREATED) 
      VALUES(:1,:2,:3,:4,LOCALTIMESTAMP(2))`,
      bind,
    )
    console.log('bind', bind)
    return responseSuccess(res, { data, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const forgotPassword = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { email } = req.body
  console.log('email', email)
  try {
    const isEmailExist = await connection.execute('SELECT * FROM auth where email=:1', [email])

    console.log('isEmailExist', isEmailExist)

    if (_.isEmpty(isEmailExist.rows)) {
      return responseError(res, httpStatus.BAD_REQUEST, 'Email not exist')
    }

    const password = generate({
      length: 8,
      numbers: true,
    })

    console.log('password', password)

    const hashPassword = bcrypt.hashSync(password, 8)

    // status 2 for new employee
    await connection.execute('UPDATE auth SET STATUS=:1, PASSWORD=:2 where email=:3', [2, hashPassword, email])

    await sendForgotPasswordEmployeeCredentials(email, password)
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const pharmacyPrescriptionList = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { HEALTHCARE_FACILITY_ID, page, rowsShown, searchTxt = ' ' } = req.body
  // SEARCH
  if (_.has(req.body, 'searchTxt')) {
    try {
      const result = await connection.execute(
        `SELECT b.ID, b.BILLABLE_ITEM_ID, b.CREATED_BY_ID, b.HEALTHCARE_FACILITY_ID,b.MEDICINE AS NAME,b.DOSAGE,b.NOTES,b.DATE_CREATED,
        b.QUANTITY,p.FIRST_NAME,p.LAST_NAME, p.ID AS PATIENT_ID,p.IMAGE_URL,bi.IS_PAID,bi.PAID_AMOUNT,b.IS_DISPENSE,v.TAGS,
        ii.BARCODE AS BARCODE_INTERNAL, ei.BARCODE AS BARCODE_EXTERNAL, ii.ID AS INTERNAL_ID, ei.ID AS EXTERNAL_ID, bi.INVENTORY_TYPE,
        ii.QUANTITY AS QUANTITY_INTERNAL, ei.QUANTITY AS QUANTITY_EXTERNAL
        FROM EPRESCRIPTIONS b
        LEFT JOIN BILLABLE_ITEMS bi ON bi.ID = b.BILLABLE_ITEM_ID
        LEFT JOIN VISITS v ON v.ID = b.VISIT_ID
        LEFT JOIN INTERNAL_INVENTORY ii ON ii.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID
        LEFT JOIN EXTERNAL_INVENTORY ei ON ei.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID
        LEFT JOIN 
        (SELECT * FROM PATIENTS p
        WHERE LOWER(p.FIRST_NAME) LIKE LOWER('%${searchTxt}%') 
        OR LOWER(p.LAST_NAME) LIKE LOWER('%${searchTxt}%') 
        ) p ON p.ID = v.PATIENT_ID
        WHERE b.HEALTHCARE_FACILITY_ID = :1
        AND p.FIRST_NAME IS NOT NULL ORDER BY b.DATE_CREATED DESC`,
        [HEALTHCARE_FACILITY_ID],
      )
      const count = result?.rows.length
      const data = result.rows.filter((a) => !a.IS_DISPENSE).slice(page * rowsShown, page * rowsShown + rowsShown)
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
    } catch (err) {
      console.log('err', err)
      return responseError(res, httpStatus.BAD_REQUEST, err)
    } finally {
      connection.close()
    }
  }

  try {
    const result = await connection.execute(
      `SELECT b.ID, b.BILLABLE_ITEM_ID, b.CREATED_BY_ID, b.HEALTHCARE_FACILITY_ID,b.MEDICINE AS NAME,b.DOSAGE,b.NOTES,b.DATE_CREATED,
      b.QUANTITY,p.FIRST_NAME,p.LAST_NAME, p.ID AS PATIENT_ID,p.IMAGE_URL,bi.IS_PAID,bi.PAID_AMOUNT,b.IS_DISPENSE,v.TAGS,
      ii.BARCODE AS BARCODE_INTERNAL, ei.BARCODE AS BARCODE_EXTERNAL, ii.ID AS INTERNAL_ID, ei.ID AS EXTERNAL_ID, bi.INVENTORY_TYPE,
      ii.QUANTITY AS QUANTITY_INTERNAL, ei.QUANTITY AS QUANTITY_EXTERNAL
      FROM EPRESCRIPTIONS b
      LEFT JOIN BILLABLE_ITEMS bi ON bi.ID = b.BILLABLE_ITEM_ID
      LEFT JOIN VISITS v ON v.ID = b.VISIT_ID
      LEFT JOIN PATIENTS p ON p.ID = v.PATIENT_ID
      LEFT JOIN INTERNAL_INVENTORY ii ON ii.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID
      LEFT JOIN EXTERNAL_INVENTORY ei ON ei.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID
      WHERE b.HEALTHCARE_FACILITY_ID = :1 ORDER BY b.DATE_CREATED DESC`,
      [HEALTHCARE_FACILITY_ID],
    )

    const count = result?.rows.length
    const data = result.rows.filter((a) => !a.IS_DISPENSE).slice(page * rowsShown, page * rowsShown + rowsShown)
    return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getWalkInPharmacyList = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { HEALTHCARE_FACILITY_ID, page, rowsShown, searchTxt = ' ' } = req.body

  if (_.has(req.body, 'searchTxt')) {
    try {
      const result = await connection.execute(
        `SELECT wip.*,ei.QUANTITY AS QUANTITY_INVENTORY,ei.ID AS INVENTORY_ID FROM WALK_IN_PHARMACY wip
        LEFT JOIN EXTERNAL_INVENTORY ei
        ON ei.ID = wip.EXTERNAL_INVENTORY_ID
        WHERE LOWER(wip.FIRST_NAME) LIKE LOWER('%${searchTxt}%') 
        OR LOWER(wip.LAST_NAME) LIKE LOWER('%${searchTxt}%') 
        AND wip.HEALTHCARE_FACILITY_ID=:1`,
        [HEALTHCARE_FACILITY_ID],
      )
      const count = result?.rows.length
      const data = result.rows.filter((a) => !a.IS_DISPENSE).slice(page * rowsShown, page * rowsShown + rowsShown)
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
    } catch (err) {
      console.log('err', err)
      return responseError(res, httpStatus.BAD_REQUEST, err)
    } finally {
      connection.close()
    }
  }

  try {
    const result = await connection.execute(`SELECT wip.*,ei.QUANTITY AS QUANTITY_INVENTORY,ei.ID AS INVENTORY_ID FROM WALK_IN_PHARMACY wip
    LEFT JOIN EXTERNAL_INVENTORY ei
    ON ei.ID = wip.EXTERNAL_INVENTORY_ID
    WHERE wip.HEALTHCARE_FACILITY_ID=:1`, [HEALTHCARE_FACILITY_ID])

    const count = result?.rows.length
    const data = result.rows.filter((a) => !a.IS_DISPENSE).slice(page * rowsShown, page * rowsShown + rowsShown)
    return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const setWalkInPharmacyList = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const data = req.body
  console.log('data', data)
  try {
    // UPDATE PAID
    if (_.has(data[0], 'id')) {
      console.log('data', data)
      await connection.executeMany(
        'update walk_in_pharmacy SET discount=:discount,is_paid=:is_paid,paid_amount=:paid_amount WHERE id=:id',
        data,
      )
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    // CREATE
    await connection.executeMany(
      `insert into walk_in_pharmacy (FIRST_NAME,LAST_NAME,MEDICINE,DOSAGE,NOTES,QUANTITY,FREQUENCY,HEALTHCARE_FACILITY_ID,
        PRICE,CREATED_BY_ID,EXTERNAL_INVENTORY_ID,BARCODE,DATE_CREATED) VALUES(:FIRST_NAME,:LAST_NAME,:MEDICINE,:DOSAGE,:NOTES,:QUANTITY,
          :FREQUENCY,:HEALTHCARE_FACILITY_ID,:PRICE,:CREATED_BY_ID, :EXTERNAL_INVENTORY_ID, :BARCODE, LOCALTIMESTAMP(2))`,
      data,
    )
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const updateServeEprescription = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { tableName, isDispense, id } = req.body
  console.log(tableName, isDispense, id)
  try {
    await connection.execute(`UPDATE ${tableName} SET IS_DISPENSE = :1, DATE_SERVED=LOCALTIMESTAMP(2) WHERE ID = :2`, [
      isDispense,
      id,
    ])
    return responseSuccess(res, { status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getServedRequest = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { name, type, startDate, endDate, hospital_facility_id } = req.body
  const types_eprescription = ['WI']
  const types_walkin = ['IP', 'OP']

  const pvt = type === 'IP' || type === 'OP' ? `AND v.PVT = '${type}'` : ''

  const date = startDate && endDate
    ? `AND TRUNC(e.DATE_SERVED) >= TO_DATE('${startDate}', 'YYYY-MM-DD')
       AND TRUNC(e.DATE_SERVED) <= TO_DATE('${endDate}', 'YYYY-MM-DD') ORDER BY e.DATE_SERVED desc `
    : 'ORDER BY e.DATE_SERVED desc'

  const dateWalkIn = startDate && endDate
    ? `AND TRUNC(wip.DATE_SERVED) >= TO_DATE('${startDate}', 'YYYY-MM-DD')
       AND TRUNC(wip.DATE_SERVED) <= TO_DATE('${endDate}', 'YYYY-MM-DD')
       ORDER BY wip.DATE_SERVED desc`
    : 'ORDER BY wip.DATE_SERVED desc'

  try {
    const getEprescription = await connection.execute(
      `SELECT e.*,p.ID AS PATIENT_ID, p.FIRST_NAME ,p.LAST_NAME,p.IMAGE_URL,
    v.PVT AS VISIT_TYPE FROM EPRESCRIPTIONS e
    LEFT JOIN VISITS v ON v.ID = e.VISIT_ID 
    LEFT JOIN PATIENTS p ON p.ID = v.PATIENT_ID 
    WHERE e.IS_DISPENSE = 1
    AND (LOWER(p.FIRST_NAME) like LOWER('%${name}%') OR LOWER(p.LAST_NAME) like LOWER('%${name}%'))
    AND e.HEALTHCARE_FACILITY_ID = :1
    ${pvt}
    ${date}`,
      [hospital_facility_id],
    )
    console.log('hospital_facility_id', name, type, startDate, endDate, hospital_facility_id)

    const getWalkIn = await connection.execute(
      `SELECT * FROM WALK_IN_PHARMACY wip 
    WHERE wip.IS_DISPENSE = 1
    AND wip.HEALTHCARE_FACILITY_ID = :1
    AND (LOWER(wip.FIRST_NAME) like LOWER('%${name}%') OR LOWER(wip.LAST_NAME) like LOWER('%${name}%'))
    ${dateWalkIn}
    `,
      [hospital_facility_id],
    )

    const walkin = types_walkin.includes(type) ? [] : getWalkIn.rows
    const eprescription = types_eprescription.includes(type) ? [] : getEprescription.rows

    return responseSuccess(res, { eprescription, walkin, status: COMMON.SUCCESS })
  } catch (error) {
    console.log('error: ', error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const setAppointment = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const data = req.body

  const {
    SCHEDULE_DATE,
    SCHEDULE_TIME,
    PATIENT_ID,
    CREATED_BY_ID,
    PVT,
    HEALTHCARE_FACILITY_ID,
    DOCTOR_ID,
    isDoctor,
    ASSIGNMENT_STATUS,
  } = data
  console.log(data)
  try {
    // UPDATE
    if (_.has(data, 'APPOINTMENT_ID')) {
      const { VISIT_ID, APPOINTMENT_ID } = data
      await connDb('UPDATE ASSIGNMENTS SET IS_LATEST_DATA=:v1 WHERE visit_id=:v2', [0, VISIT_ID])
      // ASSIGNMENT
      const createAssignmentResult = await connection.execute(
        `insert into assignments (status, created_by_id, visit_id, assigned_to_id,IS_LATEST_DATA, date_created) 
        VALUES ( :1,:2, :3, :4, '1' , LOCALTIMESTAMP(2))`,
        [ASSIGNMENT_STATUS, CREATED_BY_ID, VISIT_ID, DOCTOR_ID],
      )

      const assignmentData = await connection.execute('select * from assignments where rowid=:id', [
        createAssignmentResult.lastRowid,
      ])

      const assignmentId = assignmentData.rows[0].ID

      // APPOINTMENT
      await connection.execute(
        `UPDATE APPOINTMENT SET SCHEDULE_DATE=:1,SCHEDULE_TIME=:2,
      CREATED_BY_ID=:3, ASSIGNMENT_ID=:4 WHERE ID=:5`,
        [String(SCHEDULE_DATE), String(SCHEDULE_TIME), CREATED_BY_ID, assignmentId, APPOINTMENT_ID],
      )

      // VISIT
      if (isDoctor) {
        await connection.execute('UPDATE visits SET status=:1 WHERE ID=:2', ['CLOSE', VISIT_ID])
      }

      return responseSuccess(res, { data: assignmentData.rows, status: COMMON.SUCCESS })
    }

    // CREATE
    // VISITS
    const createVisitResult = await connection.execute(
      'insert into visits (patient_id, status, created_by_id, pvt,tags, date_created) VALUES ( :v1, :v2, :v3, :v4, LOCALTIMESTAMP(2))',
      [PATIENT_ID, 'CLOSE', CREATED_BY_ID, PVT],
    )

    const visitData = await connection.execute('select * from visits where rowid=:id', [createVisitResult.lastRowid])
    const visitId = visitData.rows[0].ID

    // ASSIGNMENT
    const createAssignmentResult = await connection.execute(
      'insert into assignments (status, created_by_id, visit_id, assigned_to_id,IS_LATEST_DATA, date_created) VALUES ( :1,:2, :3, :4,:5, LOCALTIMESTAMP(2))',
      [ASSIGNMENT_STATUS, CREATED_BY_ID, visitId, DOCTOR_ID, 1],
    )

    const assignmentData = await connection.execute('select * from assignments where rowid=:id', [
      createAssignmentResult.lastRowid,
    ])

    const assignmentId = assignmentData.rows[0].ID

    // APPOINTMENT
    await connection.execute(
      `insert into APPOINTMENT (SCHEDULE_DATE,SCHEDULE_TIME, STATUS, VISIT_ID, ASSIGNMENT_ID,
        HEALTHCARE_FACILITY_ID,CREATED_BY_ID, date_created) VALUES ( :v1, :v2, :v3, :v4,
          :v5, :v6, :v7, LOCALTIMESTAMP(2))`,
      [
        String(SCHEDULE_DATE),
        String(SCHEDULE_TIME),
        String(APPOINTMENT_STATUS.SCHEDULE),
        visitId,
        assignmentId,
        HEALTHCARE_FACILITY_ID,
        CREATED_BY_ID,
      ],
    )

    return responseSuccess(res, { data: assignmentData.rows, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const setRevisit = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const data = req.body

  const {
    SCHEDULE_DATE,
    SCHEDULE_TIME,
    PATIENT_ID,
    CREATED_BY_ID,
    PVT,
    HEALTHCARE_FACILITY_ID,
    DOCTOR_ID,
    ASSIGNMENT_STATUS,
    QUICK_NOTES,
    TAGS,
    SERVICE_ID,
    QUANTITY,
    UNIT,
    DEPARTMENT_ITEM_ID,
    IS_PAID,
  } = data
  console.log(data)
  try {
    // UPDATE
    if (_.has(data, 'VISIT_ID')) {
      const { VISIT_ID } = data

      // VISIT
      await connection.execute(
        `UPDATE visits SET QUICK_NOTES=:1,CREATED_BY_ID=:2,
           TAGS=:3, SERVICE_ID=:4  WHERE ID=:5`,
        [QUICK_NOTES, CREATED_BY_ID, TAGS, SERVICE_ID, VISIT_ID],
      )
      // ASSIGNMENT
      await connDb('UPDATE ASSIGNMENTS SET IS_LATEST_DATA=:1 WHERE visit_id=:2', [0, VISIT_ID])

      const oldBillable = await connection.execute('SELECT * FROM BILLABLE_ITEMS bi WHERE bi.VISIT_ID=:1', [VISIT_ID])

      if (oldBillable.rows[0]) {
        await connection.execute('UPDATE BILLABLE_ITEMS SET DEPARTMENT_ITEM_ID=:1 WHERE visit_id=:2', [
          DEPARTMENT_ITEM_ID,
          VISIT_ID,
        ])
      } else {
        await connection.execute(
          `INSERT INTO BILLABLE_ITEMS (VISIT_ID, QUANTITY, UNIT,  
              DEPARTMENT_ITEM_ID, IS_PAID, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, ASSIGNED_TO_ID, DATE_ASSIGNED)
              VALUES (:1, :2, :3, :4, :5, :6, :7, :8, LOCALTIMESTAMP(2))`,
          [VISIT_ID, QUANTITY, UNIT, DEPARTMENT_ITEM_ID, IS_PAID, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, PATIENT_ID],
        )
      }

      const createAssignmentResult = await connection.execute(
        `insert into assignments (status, created_by_id, visit_id, assigned_to_id,IS_LATEST_DATA, date_created) 
        VALUES ( :1,:2, :3, :4, '1' , LOCALTIMESTAMP(2))`,
        [ASSIGNMENT_STATUS, CREATED_BY_ID, VISIT_ID, DOCTOR_ID],
      )

      const assignmentData = await connection.execute('select * from assignments where rowid=:id', [
        createAssignmentResult.lastRowid,
      ])

      return responseSuccess(res, { data: assignmentData.rows, status: COMMON.SUCCESS })
    }

    // CREATE
    // VISITS
    const createVisitResult = await connection.execute(
      `insert into visits (patient_id, status, created_by_id, pvt, tags, quick_notes, service_id, date_created) 
      VALUES ( :1, :2, :3, :4, :5, :6, :7, LOCALTIMESTAMP(2))`,
      [PATIENT_ID, 'PENDING', CREATED_BY_ID, PVT, TAGS, QUICK_NOTES, SERVICE_ID],
    )

    const visitData = await connection.execute('select * from visits where rowid=:id', [createVisitResult.lastRowid])
    const visitId = visitData.rows[0].ID

    // ASSIGNMENT
    const createAssignmentResult = await connection.execute(
      'insert into assignments (status, created_by_id, visit_id, assigned_to_id,IS_LATEST_DATA, date_created) VALUES ( :1,:2, :3, :4,:5, LOCALTIMESTAMP(2))',
      [ASSIGNMENT_STATUS, CREATED_BY_ID, visitId, CREATED_BY_ID, 1],
    )

    const assignmentData = await connection.execute('select * from assignments where rowid=:id', [
      createAssignmentResult.lastRowid,
    ])

    const assignmentId = assignmentData.rows[0].ID

    // APPOINTMENT
    await connection.execute(
      `insert into APPOINTMENT (SCHEDULE_DATE,SCHEDULE_TIME, STATUS, VISIT_ID, ASSIGNMENT_ID,
        HEALTHCARE_FACILITY_ID,CREATED_BY_ID, date_created) VALUES ( :v1, :v2, :v3, :v4,
          :v5, :v6, :v7, LOCALTIMESTAMP(2))`,
      [
        String(SCHEDULE_DATE),
        String(SCHEDULE_TIME),
        String(APPOINTMENT_STATUS.SCHEDULE),
        visitId,
        assignmentId,
        HEALTHCARE_FACILITY_ID,
        CREATED_BY_ID,
      ],
    )

    await connection.execute(
      `INSERT INTO BILLABLE_ITEMS (VISIT_ID, QUANTITY, UNIT,  
        DEPARTMENT_ITEM_ID, IS_PAID, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, ASSIGNED_TO_ID, DATE_ASSIGNED)
        VALUES (:1, :2, :3, :4, :5, :6, :7, :8, LOCALTIMESTAMP(2))`,
      [visitId, QUANTITY, UNIT, DEPARTMENT_ITEM_ID, IS_PAID, HEALTHCARE_FACILITY_ID, CREATED_BY_ID, PATIENT_ID],
    )

    return responseSuccess(res, { assignment: assignmentData.rows, visit: visitData.rows, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const scheduleFollowUp = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const data = req.body

  const { SCHEDULE_DATE, SCHEDULE_TIME, PATIENT_ID, TAGS, PVT, CREATED_BY_ID, HEALTHCARE_FACILITY_ID, DOCTOR_ID } = data
  console.log(data)
  try {
    // VISITS
    const createVisitResult = await connection.execute(
      'insert into visits (patient_id, status, tags, created_by_id, pvt, date_created) VALUES ( :v1, :v2, :v3, :v4, :v5, LOCALTIMESTAMP(2))',
      [PATIENT_ID, 'PENDING', TAGS, CREATED_BY_ID, PVT],
    )
    console.log({ createVisitResult })

    const visitData = await connection.execute('select * from visits where rowid=:id', [createVisitResult.lastRowid])
    const visitId = visitData.rows[0].ID

    // ASSIGNMENT
    const createAssignmentResult = await connection.execute(
      'insert into assignments (status, created_by_id, visit_id, assigned_to_id,IS_LATEST_DATA, date_created) VALUES ( :1,:2, :3, :4,:5, LOCALTIMESTAMP(2))',
      ['FOR_RE_SCHEDULE_FOLLOW_UP', CREATED_BY_ID, visitId, DOCTOR_ID, 1],
    )

    const assignmentData = await connection.execute('select * from assignments where rowid=:id', [
      createAssignmentResult.lastRowid,
    ])

    const assignmentId = assignmentData.rows[0].ID

    // APPOINTMENT
    const createdAppointmentResult = await connection.execute(
      `insert into APPOINTMENT (SCHEDULE_DATE,SCHEDULE_TIME, STATUS, VISIT_ID, ASSIGNMENT_ID,
        HEALTHCARE_FACILITY_ID,CREATED_BY_ID, date_created) VALUES ( :v1, :v2, :v3, :v4,
          :v5, :v6, :v7, LOCALTIMESTAMP(2))`,
      [
        String(SCHEDULE_DATE),
        String(SCHEDULE_TIME),
        String(APPOINTMENT_STATUS.SCHEDULE),
        visitId,
        assignmentId,
        HEALTHCARE_FACILITY_ID,
        CREATED_BY_ID,
      ],
    )
    const appointmentData = await connection.execute('select * from appointment where rowid=:id', [
      createdAppointmentResult.lastRowid,
    ])

    return responseSuccess(res, {
      data: { assignment: assignmentData.rows, appointment: appointmentData.rows, visit: visitData.rows },
      status: COMMON.SUCCESS,
    })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getAppointments = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { HEALTHCARE_FACILITY_ID, page, rowsShown, type, searchTxt = ' ' } = req.body

  console.log({ rowsShown })
  console.log({ page })

  let str = ''

  try {
    const selectEmployeeRole = await connection.execute(
      `SELECT * FROM EMPLOYEE_ROLE WHERE 
    HEALTHCARE_FACILITY_ID =:1 AND LOWER(NAME) LIKE LOWER(:2)`,
      [HEALTHCARE_FACILITY_ID, 'doctor'],
    )
    const doctor_id = selectEmployeeRole?.rows[0]?.ID
    switch (type) {
      case 'today':
        str = "TO_DATE(a.SCHEDULE_DATE, 'YYYY-MM-DD') = trunc(CURRENT_DATE)"
        break
      case 'unassigned':
        str = "assign.STATUS = 'FOR_NURSE_UPDATE_START'"
        break
      case 'scheduled':
        str = `er.ID = ${doctor_id}`
        break
      case 'today_doctor':
        str = `TO_DATE(a.SCHEDULE_DATE, 'YYYY-MM-DD') = trunc(CURRENT_DATE) AND er.ID = ${doctor_id}`
        break
      default: // get all
        str = 'p.LAST_NAME IS NOT NULL'
        break
    }

    let data = []
    // SEARCH
    if (_.has(req.body, 'searchTxt')) {
      const result = await connection.execute(
        `
      SELECT a.*,p.FIRST_NAME ,p.LAST_NAME ,
      p.ID AS PATIENT_ID,p.IMAGE_URL AS image_url,p.AGE,p.GENDER,p.PHONE_NUMBER,
      assign.ID AS ASSIGNMENT_ID,assign.STATUS AS ASSIGNMENT_STATUS,
      v.DATE_CREATED AS visit_date_created,v.TAGS AS TAGS,v.QUICK_NOTES,
      e.FIRST_NAME AS doctor_FNAME,e.LAST_NAME AS doctor_LNAME,
      e.PREFIX,e.IMAGE_URL AS doctor_IMAGE_URL,e.ID AS EMPLOYEE_ID
      FROM APPOINTMENT a 
      LEFT JOIN VISITS v on v.ID = a.VISIT_ID 
      LEFT JOIN 
      (SELECT * FROM PATIENTS p
      WHERE LOWER(p.FIRST_NAME) LIKE LOWER('%${searchTxt}%') 
      OR LOWER(p.LAST_NAME) LIKE LOWER('%${searchTxt}%') 
      ) p ON p.ID = v.PATIENT_ID
      LEFT JOIN (select *
      from assignments z 
      where date_created = (select max(date_created) as max_date 
      from assignments y 
      where y.visit_id = z.visit_id 
      group by visit_id)) assign on assign.VISIT_ID = v.ID 
      LEFT JOIN EMPLOYEES e ON e.ID = assign.ASSIGNED_TO_ID
      LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID 
      Where ${str}
      AND a.HEALTHCARE_FACILITY_ID = :1
      AND p.FIRST_NAME IS NOT NULL`,
        [HEALTHCARE_FACILITY_ID],
      )

      const count = result?.rows.length
      if (page >= 0 && rowsShown) {
        data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown)
      } else {
        data = result.rows
      }
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
    }

    const result = await connection.execute(
      `
    SELECT a.*,p.FIRST_NAME ,p.LAST_NAME ,
    p.ID AS PATIENT_ID,p.IMAGE_URL AS image_url,p.AGE,p.GENDER,p.PHONE_NUMBER,
    assign.ID AS ASSIGNMENT_ID,assign.STATUS AS ASSIGNMENT_STATUS,
    v.DATE_CREATED AS visit_date_created,v.TAGS AS TAGS,v.QUICK_NOTES,
    e.FIRST_NAME AS doctor_FNAME,e.LAST_NAME AS doctor_LNAME,
    e.PREFIX,e.IMAGE_URL AS doctor_IMAGE_URL,e.ID AS EMPLOYEE_ID
    FROM APPOINTMENT a 
    LEFT JOIN VISITS v on v.ID = a.VISIT_ID 
    LEFT JOIN PATIENTS p on p.ID = v.PATIENT_ID 
    LEFT JOIN (select *
    from assignments z 
    where date_created = (select max(date_created) as max_date 
    from assignments y 
    where y.visit_id = z.visit_id 
    group by visit_id)) assign on assign.VISIT_ID = v.ID 
    LEFT JOIN EMPLOYEES e ON e.ID = assign.ASSIGNED_TO_ID
    LEFT JOIN EMPLOYEE_ROLE er ON er.ID = e.EMPLOYEE_ROLE_ID 
    Where ${str}
    AND a.HEALTHCARE_FACILITY_ID = :1`,
      [HEALTHCARE_FACILITY_ID],
    )

    const count = result?.rows.length

    if (page >= 0 && rowsShown) {
      data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown)
      console.log({ data })
    } else {
      data = result.rows
    }
    return responseSuccess(res, { count, data, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getPatientQueueAppointment = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { HEALTHCARE_FACILITY_ID, type } = req.body

  let str = ''

  switch (type) {
    case 'today':
      // er.ID = 1 is for doctor
      str = "TO_DATE(a.SCHEDULE_DATE, 'YYYY-MM-DD') = trunc(CURRENT_DATE)"
      break
    case 'today_doctor':
      str = "TO_DATE(a.SCHEDULE_DATE, 'YYYY-MM-DD') = trunc(CURRENT_DATE) AND er.ID = '1'"
      break
    default: // get all
      str = "TO_DATE(a.SCHEDULE_DATE, 'YYYY-MM-DD') = trunc(CURRENT_DATE)"
      break
  }

  try {
    let arr = []
    const appointments = await connection.execute(
      `SELECT * FROM APPOINTMENT a 
    WHERE a.HEALTHCARE_FACILITY_ID = :1 AND ${str}`,
      [HEALTHCARE_FACILITY_ID],
    )

    const patients = await connection.execute(
      `SELECT * FROM PATIENTS a 
    WHERE a.HEALTHCARE_FACILITY_ID = :1`,
      [HEALTHCARE_FACILITY_ID],
    )

    const insurances = await connection.execute(
      `SELECT * FROM PATIENT_INSURANCE a 
    WHERE a.HEALTHCARE_FACILITY_ID = :1`,
      [HEALTHCARE_FACILITY_ID],
    )

    const assignments = await connection.execute(
      `select *
      from assignments z
      where date_created = (select max(date_created) as max_date
      from assignments y
      where y.visit_id = z.visit_id
      group by visit_id)`,
      [],
    )

    const visits = await connection.execute('SELECT * FROM VISITS v', [])

    await Promise.all(
      visits.rows.map((item) => {
        const objAppointment = appointments.rows.filter((a) => a.VISIT_ID === item.ID)[0]
        const objPatient = patients.rows.filter((a) => a.ID === item.PATIENT_ID)[0]
        const objInsurance = insurances.rows.filter((a) => a.PATIENT_ID === item.PATIENT_ID)[0]
        const objAssignment = assignments.rows.filter((a) => a.VISIT_ID === item.ID)[0]
        const tagsArray = item.TAGS?.split(',') || []
        if (!_.isEmpty(objAppointment) || tagsArray.includes('Tag as emergency')) {
          if (!_.isEmpty(objPatient) && !_.isEmpty(objAppointment)) {
            arr = [
              ...arr,
              {
                visits: item,
                appointments: objAppointment,
                patients: objPatient,
                assignments: objAssignment,
                insurances: objInsurance,
              },
            ]
          }
        }
        return ''
      }),
    )

    return responseSuccess(res, { data: arr, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getAllOtherPatientData = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { PATIENT_ID } = req.body
  const tables = [
    'laboratories',
    'admission',
    'patient_allergies',
    'medications',
    'skeletal_buttons',
    'eprescriptions',
    'appointment',
    'diagnosis',
    'medical_procedure',
  ]
  try {
    const visitResult = await connection.execute(
      'SELECT * FROM VISITS v WHERE v.DATE_CREATED  = (select max(y.DATE_CREATED ) as max_date FROM VISITS y WHERE y.PATIENT_ID = v.PATIENT_ID GROUP BY PATIENT_ID) AND v.PATIENT_ID = :PATIENT_ID',
      [PATIENT_ID],
    )

    const visit = visitResult?.rows[0]

    const { ID: VISIT_ID } = visit

    let data = {}

    await Promise.all(
      tables.map(async (item) => {
        const result = await connection.execute(`SELECT * FROM ${item} WHERE VISIT_ID = :1`, [VISIT_ID])
        data = { ...data, [item]: result.rows }
        return ''
      }),
    )

    // Get Patient Data
    const patient = await connection.execute('select * from PATIENTS p where p.ID=:PATIENT_ID', [PATIENT_ID])

    // Get Completed Lab Data
    const lab = await connection.execute(
      `select b.ID, b.CATEGORY, b.NAME, b.REQUEST_ID, c.FILE_URL, b.COMMENTS
      from laboratory_status a
      inner join laboratories b on a.laboratory_request_id = b.id
      inner join laboratory_attachments c on c.laboratory_request_id = b.id
      where b.visit_id = :v1
      and a.status = 'completed'`,
      [VISIT_ID],
    )

    // Get All Patient's Visits Data
    const visits = await connection.execute('select * FROM VISITS where PATIENT_ID = :1 ORDER BY DATE_CREATED DESC', [
      PATIENT_ID,
    ])

    // Get Patient Insurance Data
    let insurance = []
    const insuranceResult = await connection.execute(
      'select p_i.ID AS PATIENT_INSURANCE_ID,  p_i.TYPE AS PI_TYPE,p_i.COMPANY_NAME AS PI_COMPANY_NAME,p_i.INSURANCE_TYPE AS  PI_INSURANCE_TYPE,p_i.ACCOUNT_NUMBER AS PI_ACCOUNT_NUMBER, p_i.DEPENDENT AS PI_DEPENDENT,p_i.CATEGORY AS PI_CATEGORY,p_i.PATIENT_ID AS PI_PATIENT_ID, p_i.INSURANCE_COMPANY AS PI_INSURANCE_COMPANY from PATIENT_INSURANCE p_i  where p_i.PATIENT_ID=:PATIENT_ID',
      [PATIENT_ID],
    )
    if (insuranceResult?.rows) {
      insurance = insuranceResult?.rows
    }

    // Get Latest Assignment Data
    const assignment = await connection.execute(
      'SELECT * FROM ASSIGNMENTS a WHERE a.DATE_CREATED  = (select max(y.DATE_CREATED) as max_date FROM ASSIGNMENTS y WHERE y.VISIT_ID = a.VISIT_ID GROUP BY VISIT_ID) AND a.VISIT_ID=:VISIT_ID',
      [VISIT_ID],
    )

    data = {
      ...data,
      patient: patient.rows,
      completeLab: lab.rows,
      visit: visitResult?.rows,
      visits: visits.rows,
      insurance,
      assignment: assignment?.rows,
    }

    return responseSuccess(res, { data, status: COMMON.SUCCESS })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}

export const getVisitAndAppointment = async (req, res) => {
  const connection = await oracledb.getConnection('hrpool')
  const { PATIENT_ID } = req.body
  try {
    const visits = await connection.execute(
      ` SELECT v.* FROM VISITS v
      LEFT JOIN APPOINTMENT a ON a.VISIT_ID = v.ID
      WHERE TO_DATE(a.SCHEDULE_DATE, 'YYYY-MM-DD') = trunc(CURRENT_DATE)
      AND v.PATIENT_ID = :1
      AND v.STATUS = 'PENDING'`,
      [PATIENT_ID],
    )

    if (_.isEmpty(visits.rows)) {
      return responseSuccess(res, {
        visit: [],
        appointment: [],
        assignment: [],
        status: COMMON.SUCCESS,
      })
    }

    const appointment = await connection.execute('SELECT * FROM APPOINTMENT a WHERE a.VISIT_ID = :1', [
      visits.rows[0]?.ID,
    ])

    // const visit = visits.rows.find((a) => a.ID === appointment.rows[0]?.VISIT_ID);
    const assignments = await connection.execute(
      `
        SELECT  *
        FROM assignments z
        WHERE date_created = (SELECT MAX(date_created) as max_date
        FROM assignments y
        WHERE y.visit_id = z.visit_id
        GROUP BY visit_id)
        AND z.VISIT_ID = :1`,
      [visits.rows[0]?.ID],
    )

    return responseSuccess(res, {
      visit: visits.rows,
      appointment: appointment.rows,
      assignment: assignments.rows,
      status: COMMON.SUCCESS,
    })
  } catch (error) {
    console.log(error)
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${error.message}`)
  } finally {
    connection.close()
  }
}
