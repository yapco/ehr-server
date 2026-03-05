import httpStatus from 'http-status';
import oracledb from 'oracledb';
import { connDb } from '../../services/db.js';
import constants, { COMMON, DEFAULT_DEPARTMENT, DEFAULT_ROOM_TYPES, DEFAULT_STATIC_DATA } from '../constants/constants.js';
import messages from '../constants/messages.js';
import { responseError, responseSuccess } from '../helpers/response.js';
import { createAuthWithEmail } from './data.controller.js';

export const createFacilityGroup = async (req, res) => {
  const { name, additionalDetails, createdBy } = req.body;

  const result = await connDb(
    'insert into healthcare_group (name,additional_details,created_by,date_created) VALUES(:1,:2,:3,LOCALTIMESTAMP(2))',
    [name, additionalDetails, createdBy],
  );

  if (result?.rowsAffected) {
    return responseSuccess(res, {
      name,
      additionalDetails,
      createdBy,
      status: constants.loginStatus.success,
    });
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.auth.userNotExists);
};

export const createHospitalAdmin = async (req, res, id) => {
  const connection = await oracledb.getConnection('hrpool');

  const {
    first_name, last_name, image_url, phone_number, created_by_id,
  } = req.body;

  try {
    const getAuthId = await connDb('select * from auth where rowid=:id', [id]);
    const result = await connection.execute(
      `insert into hospital_admins (
        first_name,
        last_name,
        image_url,
        phone_number,auth_id,
        created_by_id,date_created) VALUES(:1,:2,:3,:4,:5,:6,LOCALTIMESTAMP(2)) `,
      [first_name, last_name, image_url, phone_number, getAuthId.rows[0].ID, created_by_id],
    );
    const rowId = result.lastRowid;
    return { rowId, status: constants.loginStatus.success };
  } catch (error) {
    console.error('error: ', error);
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } finally {
    connection.close();
  }
};

const createHealthCareFacilityTable = async (req, res, rowId) => {
  const connection = await oracledb.getConnection('hrpool');
  const {
    name, state, city, country, street, logo_url, facility_type_id, healthcare_group_id, created_by_id,
  } = req.body;

  try {
    const getHospitalAdminId = await connection.execute('select * from hospital_admins where rowid=:id', [rowId]);

    const healthcare = await connection.execute(
      `insert into HEALTHCARE_FACILITY (name,
        state,
        city,
        country,
        street,
        logo_url,
        facility_type_id,
        healthcare_group_id,
        created_by_id,
        hospital_admin_id,date_created) VALUES(:1,:2,:3,:4,:5,:6,:7,:8,:9,:10,LOCALTIMESTAMP(2))`,
      [
        name,
        state,
        city,
        country,
        street,
        logo_url,
        facility_type_id,
        healthcare_group_id,
        created_by_id,
        getHospitalAdminId.rows[0].ID,
      ],
    );

    const rowIdHealthcare = healthcare.lastRowid;

    const HEALTHCARE_FACILITY_ID = await connection.execute('select * from HEALTHCARE_FACILITY where rowid=:id', [rowIdHealthcare]);

    const employee_role_arr = [{ NAME: 'DOCTOR', DETAILS: 'Doctor Role', HEALTHCARE_FACILITY_ID: HEALTHCARE_FACILITY_ID.rows[0].ID },
      { NAME: 'NURSE', DETAILS: 'Nurse Role', HEALTHCARE_FACILITY_ID: HEALTHCARE_FACILITY_ID.rows[0].ID },
      { NAME: 'INTAKE', DETAILS: 'Intake Role', HEALTHCARE_FACILITY_ID: HEALTHCARE_FACILITY_ID.rows[0].ID }];
    console.log(employee_role_arr);

    // CREATE EMPLOYEE ROLES
    await connection.executeMany(
      'insert into EMPLOYEE_ROLE (NAME,DETAILS,HEALTHCARE_FACILITY_ID) VALUES(:NAME,:DETAILS,:HEALTHCARE_FACILITY_ID)',
      employee_role_arr,
    );

    // CREATE STATIC DATA
    const staticData = DEFAULT_STATIC_DATA.map((data) => ({...data, HEALTHCARE_FACILITY_ID: HEALTHCARE_FACILITY_ID.rows[0].ID}))

    await connection.executeMany('insert into STATIC_DATA (TYPE,NAME,HEALTHCARE_FACILITY_ID) VALUES(:TYPE, :NAME, :HEALTHCARE_FACILITY_ID)', staticData)


    // CREATE DEFAULT DEPARTMENTS
    const departmentsData = DEFAULT_DEPARTMENT.map((department) => ({...department, CREATED_BY_ID: getHospitalAdminId.rows[0].ID,HEALTHCARE_FACILITY_ID: HEALTHCARE_FACILITY_ID.rows[0].ID }))
    await connection.executeMany(`INSERT INTO DEPARTMENTS (NAME, DESCRIPTION, NUMBER_OF_FLOORS,  CREATED_BY_ID, HEALTHCARE_FACILITY_ID, DATE_CREATED ) VALUES (:NAME, :DESCRIPTION, :NUMBER_OF_FLOORS, :CREATED_BY_ID, :HEALTHCARE_FACILITY_ID, LOCALTIMESTAMP(2))`, departmentsData)


  // CREATE DEFAULT ROOM_TYPES
  const roomTypesData = DEFAULT_ROOM_TYPES.map((type) => ({...type, CREATED_BY_ID: getHospitalAdminId.rows[0].ID}))
  const roomTypesResult = await connection.executeMany(`insert into room_types (NAME,DESCRIPTION, COLOR, IS_FOR_ADMISSION,CREATED_BY_ID,date_created) VALUES(:NAME,:DESCRIPTION,:COLOR,:IS_FOR_ADMISSION,:CREATED_BY_ID, LOCALTIMESTAMP(2))`, roomTypesData)


    return '';
  } catch (error) {
    console.error('createHealthCareFacilityTable ERR: ', error);
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } finally {
    connection.close();
  }
};

export const createHealthCareFacility = async (req, res, next) => {
  const connection = await oracledb.getConnection('hrpool');

  try {
    const createAuthUser = await createAuthWithEmail(req, res, next);

    if (createAuthUser.status === constants.loginStatus.success) {
      const { rowId } = createAuthUser;
      const createHospitalAdminUser = await createHospitalAdmin(req, res, rowId);
      const rowIdAdmin = createHospitalAdminUser.rowId;
      await createHealthCareFacilityTable(req, res, rowIdAdmin);
      return responseSuccess(res, {
        status: constants.loginStatus.success,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (error) {
    console.error('createHealthCareFacility ERR: ', error);
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } finally {
    connection.close();
  }
};

export const editHealthCareFacility = async (req, res) => {
  const {
    name, state, city, country, street, logo_url, facility_type_id, id,
  } = req.body;

  const result = await connDb(
    `UPDATE HEALTHCARE_FACILITY SET NAME=:1,STATE=:2,CITY=:3,
    COUNTRY=:4,STREET=:5,LOGO_URL=:6, FACILITY_TYPE_ID=:7 where id=:8`,
    [name, state, city, country, street, logo_url, facility_type_id, id],
  );

  if (result?.rowsAffected) {
    return responseSuccess(res, {
      status: constants.loginStatus.success,
    });
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
};

export const editHospitalAdmin = async (req, res) => {
  const {
    first_name, last_name, phone_number, created_by_id, logo_url, hospital_admin_id, authId, email,
  } = req.body;
  const result = await connDb(
    'UPDATE HOSPITAL_ADMINS SET FIRST_NAME=:1,LAST_NAME=:2,PHONE_NUMBER=:3,CREATED_BY_ID=:4,IMAGE_URL=:5 where id=:6',
    [first_name, last_name, phone_number, created_by_id, logo_url, hospital_admin_id],
  );

  if (result?.rowsAffected) {
    const resultForAuth = await connDb('UPDATE AUTH SET EMAIL=:1 where ID=:2', [email, authId]);

    if (resultForAuth?.rowsAffected) {
      return responseSuccess(res, {
        status: constants.loginStatus.success,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, 'AUTH email update error');
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
};

export const moveHealthCareFacility = async (req, res) => {
  const { groupId, id } = req.body;
  const result = await connDb('UPDATE HEALTHCARE_FACILITY SET HEALTHCARE_GROUP_ID=:1 where ID=:2', [groupId, id]);

  if (result?.rowsAffected) {
    return responseSuccess(res, {
      status: constants.loginStatus.success,
    });
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
};

export const getSaTable = async (req, res) => {
  const { createdBy, table } = req.body;

  const result = await connDb(`select * from ${table} where created_by=:created_by`, [createdBy]);

  if (result?.rows) {
    return responseSuccess(res, {
      result,
      status: constants.loginStatus.success,
    });
  }
  return responseError(res, httpStatus.UNAUTHORIZED, messages.auth.userNotExists);
};

export const getHospitalFacilityIndividual = async (req, res) => {
  const result = await connDb(
    `select * from healthcare_facility
    INNER JOIN hospital_admins ON healthcare_facility.HOSPITAL_ADMIN_ID = hospital_admins.ID
    INNER JOIN AUTH ON hospital_admins.AUTH_ID = AUTH.ID
    INNER JOIN facility_type ON healthcare_facility.FACILITY_TYPE_ID = facility_type.ID
    where healthcare_facility.healthcare_group_id=:1`,
    [req.body.groupId],
  );

  if (result?.rows) {
    const data = result.rows;
    return responseSuccess(res, {
      data,
      status: COMMON.SUCCESS,
    });
  }
  return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);
};

export const getHospitalFacilityStaticData = async (req, res) => {
  try {
    const {HEALTHCARE_FACILITY_ID} = req.body
    console.log({HEALTHCARE_FACILITY_ID})
    const result = await connDb(`SELECT * FROM STATIC_DATA sd where sd.HEALTHCARE_FACILITY_ID=:HEALTHCARE_FACILITY_ID`, [HEALTHCARE_FACILITY_ID])
  
    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);
  } catch (error) {
    console.log({error})
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);
  }
}


export const addHospitalFacilityStaticData = async (req, res) => {
  const {NAME, TYPE, HEALTHCARE_FACILITY_ID} = req.body
  try {
    const result = await connDb(
      'insert into STATIC_DATA (NAME,TYPE, HEALTHCARE_FACILITY_ID) VALUES(:1,:2,:3)',
      [NAME, TYPE, HEALTHCARE_FACILITY_ID],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    console.log({error})
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}

export const editHospitalFacilityStaticData = async (req, res) => {
  const {NAME, TYPE, HEALTHCARE_FACILITY_ID, ID} = req.body
  try {
    // const result = await connDb(`UPDATE STATIC_DATA SET NAME=:1, TYPE=:2 WHERE ID=:3`, 
    // [NAME, TYPE, ID])
    const result = await connDb(`UPDATE STATIC_DATA SET NAME=:1, TYPE=:2, HEALTHCARE_FACILITY_ID=:3 WHERE ID=:4`, 
    [NAME, TYPE, HEALTHCARE_FACILITY_ID, ID])
    if(result?.rowsAffected){
      return responseSuccess(res, { status: COMMON.SUCCESS })
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  } catch (error) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)
  }
}


export const deleteFacilityData = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, AUTH_ID } = req.body

  console.log({HEALTHCARE_FACILITY_ID})

  try {
    const healthCareResult = await connDb('select * from HEALTHCARE_FACILITY hf where hf.ID = :1', [HEALTHCARE_FACILITY_ID])
    const FACILITY_ADMIN_ID = healthCareResult.rows[0].HOSPITAL_ADMIN_ID

    const tablesWithAdminIds = ['ROOM_TYPES', 'EMPLOYEE_SCHEDULE', 'ACCESS_MANAGEMENT']    
    const tablesWiFacilityIds = ['ROOMS', 'DEPARTMENT_ITEM', 'DEPARTMENT_ITEM_TYPES', 'DEPARTMENT_CATEGORIES', 'EMPLOYEES', 'DEPARTMENTS','EMPLOYEE_ROLE', 'STATIC_DATA', 'STATUS_TIMEOUT']
    
   await Promise.all(tablesWithAdminIds.map(async (table) => await connDb(`delete from ${table} t where t.CREATED_BY_ID = :1`, [FACILITY_ADMIN_ID])))

   await Promise.all(tablesWiFacilityIds.map(async (table) => await connDb(`delete from ${table} t where t.HEALTHCARE_FACILITY_ID=:1`, [HEALTHCARE_FACILITY_ID])))
    
    await connDb(`DELETE FROM AUTH a WHERE a.ID = :1`, [AUTH_ID])

    return responseSuccess(res, {
      status: COMMON.SUCCESS,
    })

  } catch (error) {
    console.log({error})
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error)    
  }
}
