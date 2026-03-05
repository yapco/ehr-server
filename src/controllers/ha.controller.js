/* eslint-disable consistent-return */
import httpStatus from 'http-status';
import _ from 'lodash';
import OracleDB from 'oracledb';
import { generate } from 'generate-password';
import bcrypt from 'bcryptjs';
import { connDb, multiConnDb } from '../../services/db.js';
import { COMMON } from '../constants/constants.js';
import messages from '../constants/messages.js';
import { responseError, responseSuccess } from '../helpers/response.js';
import {
  sendEmailVerificationCodeEmployeeLogin,
  getIdOfLastRow,
} from '../repository/ha.repositories.js';

export const createRoomType = async (req, res) => {
  const {
    name, description, color, is_for_admission, createdBy,
  } = req.body;

  try {
    const result = await connDb(
      'insert into room_types (name,description, color, is_for_admission,CREATED_BY_ID,date_created) VALUES(:1,:2,:3,:4,:5, LOCALTIMESTAMP(2))',
      [name, description, color, is_for_admission, createdBy],
    );
  
    if (result?.rowsAffected) {
      const newData = await connDb('select * from room_types rt where rt.ID=:1', [result.lastRowid])
      return responseSuccess(res, {
        data:newData.rows,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error); 
  } catch (error) {
    console.log({error})
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);     
  }
};
export const updateRoomType = async (req, res) => {
  const {
    name, description, color, is_for_admission, id
  } = req.body;

  try {
    const result = await connDb(
      'update room_types set name=:name, description=:description, color=:color, is_for_admission=:is_for_admission where id=:id',
      [name, description, color, is_for_admission, id],
    );
  
    if (result?.rowsAffected) {
      const newData = await connDb('select * from room_types rt where rt.ID=:1', [result.lastRowid])
      return responseSuccess(res, {
        data:newData.rows,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error); 
  } catch (error) {
    console.log({error})
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);     
  }
};

export const createNewRole = async (req, res) => {
  const { name, details } = req.body;

  const result = await connDb('insert into room_types (name,description) VALUES(:1,:2))', [name, details]);

  if (result?.rowsAffected) {
    return responseSuccess(res, { name, details });
  }
  return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
};

export const createEmployee = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');
  const data = req.body;
  const {
    email,
    user_role,
    location,
    additionalDetails,
    departmentId,
    prefix,
    lastName,
    firstName,
    gender,
    birthDate,
    age,
    phoneNumber,
    imageUrl,
    employeeRoleId,
    createdBy,
    healthCareId,
  } = data.empData;

  const empBind = [
    firstName,
    lastName,
    gender,
    birthDate,
    age,
    email,
    prefix,
    imageUrl,
    phoneNumber,
    location,
    additionalDetails,
    createdBy,
    healthCareId,
    departmentId,
    employeeRoleId,
  ];

  try {
    const password = generate({
      length: 8,
      numbers: true,
    });
    const hashPassword = bcrypt.hashSync(password, 8);
    // status 2 for new employee

    const authUser = await connection.execute(
      'insert into auth (email,password,status, user_role,date_created) VALUES(:1,:2,:3,:4,LOCALTIMESTAMP(2))',
      [email, hashPassword, 2, user_role],
    );

    await sendEmailVerificationCodeEmployeeLogin(email, password);


    const getAuthId = await connection.execute('select * from auth where rowid=:id', [authUser.lastRowid]);

    empBind.push(getAuthId.rows[0].ID)


    const empCreate = await connection.execute(
      `insert into employees (FIRST_NAME, LAST_NAME, GENDER, BIRTH_DATE, AGE, EMAIL, PREFIX, IMAGE_URL, PHONE_NUMBER, LOCATION,
          ADDITIONAL_DETAILS, CREATED_BY_ID, HEALTHCARE_FACILITY_ID, DEPARTMENT_ID, EMPLOYEE_ROLE_ID, AUTH_ID, DATE_CREATED) VALUES(:1, :2, :3, :4, :5, :6, :7, :8, :9, :10, :11, :12, :13, :14, :15, :16, LOCALTIMESTAMP(2))`,
      empBind,
    );


    const empData = await connection.execute('select * from employees where rowid=:id', [empCreate.lastRowid]);
    const empId = empData.rows[0].ID;


    // eslint-disable-next-line array-callback-return
    const accessArr = data.access.map((i) => {
      if (i.ROLE_ID === empData.rows[0].EMPLOYEE_ROLE_ID) return { ROLE_ID:i.ROLE_ID,NAME:i.NAME,CATEGORY:i.CATEGORY,VIEW_ACCESS:i.VIEW_ACCESS,ADD_ACCESS:i.ADD_ACCESS,EDIT_ACCESS:i.EDIT_ACCESS,DELETE_ACCESS:i.DELETE_ACCESS,SERVE_ACCESS:i.SERVE_ACCESS,PRINT_ACCESS:i.PRINT_ACCESS,SCAN_ACCESS:i.SCAN_ACCESS, employeeId: empId };
    });
    console.log({accessArr})

    await connection.executeMany(
      `insert into EMPLOYEE_ACCESS (ROLE_ID,NAME,CATEGORY,
        VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,DELETE_ACCESS,SERVE_ACCESS,PRINT_ACCESS,SCAN_ACCESS,EMPLOYEE_ID,DATE_CREATED)
         VALUES(:ROLE_ID,:NAME,:CATEGORY,:VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,:SERVE_ACCESS,:PRINT_ACCESS,:SCAN_ACCESS,:employeeId,LOCALTIMESTAMP(2))`,
      accessArr,
    );


    const scheduleArr = data.schedule.map((i) => ({ ...i, employeeId: empId }));

    await connection.executeMany(
      'insert into EMPLOYEE_SCHEDULE (TIME_FROM,TIME_TO,DAY,EMPLOYEE_ID,CREATED_BY_ID,CREATED_DATE) VALUES(:time_from,:time_to,:day,:employeeId,:createdById,LOCALTIMESTAMP(2))',
      scheduleArr,
    );

    return responseSuccess(res, messages.generalMessage.success);
  } catch (err) {
    console.log('This is the error ', err);
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } finally {
    connection.close();
  }
};

export const editEmployee = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');
  const data = req.body;

  const {
    email,
    location,
    additionalDetails,
    departmentId,
    prefix,
    lastName,
    firstName,
    gender,
    birthDate,
    age,
    phoneNumber,
    imageUrl,
    employeeRoleId,
    id,
  } = data.empData;

  const empBind = [
    firstName,
    lastName,
    gender,
    birthDate,
    age,
    email,
    prefix,
    imageUrl,
    phoneNumber,
    location,
    additionalDetails,
    departmentId,
    employeeRoleId,
    id,
  ];

  try {
    // EMPLOYEE UPDATE
    await connection.execute(
      `UPDATE EMPLOYEES SET FIRST_NAME=:1,LAST_NAME=:2,GENDER=:3,BIRTH_DATE=:4,AGE=:5,EMAIL=:6,PREFIX=:7,IMAGE_URL=:8,
      PHONE_NUMBER=:9,LOCATION=:10,ADDITIONAL_DETAILS=:11,DEPARTMENT_ID=:12,EMPLOYEE_ROLE_ID=:13 WHERE ID=:14`,
      empBind,
    );

    // DELETE EMPLOYEE ACCESS FIRST
    await  connection.execute(
      'DELETE FROM EMPLOYEE_ACCESS WHERE EMPLOYEE_ID=:1',
      [id],
    );

    // console.log("employeeId ", id)

    // UPDATE EMPLOYEE ACCESS FIRST
    const accessArr = data.access.map((item) => (Object.values({
          NAME: item.NAME,
          CATEGORY: item.CATEGORY,
          ROLE_ID: item.ROLE_ID,
          VIEW_ACCESS: item.VIEW_ACCESS,
          ADD_ACCESS: item.ADD_ACCESS,
          EDIT_ACCESS: item.EDIT_ACCESS,
          DELETE_ACCESS: item.DELETE_ACCESS,
          SERVE_ACCESS: item?.SERVE_ACCESS ?? 0,
          SCAN_ACCESS: item?.SCAN_ACCESS ?? 0,
          PRINT_ACCESS: item?.PRINT_ACCESS ?? 0,
          employeeId: id
    })))
    // console.log({accessArr})
    await connection.executeMany(
      `insert into EMPLOYEE_ACCESS (NAME,CATEGORY,ROLE_ID,VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,
      DELETE_ACCESS,SERVE_ACCESS,SCAN_ACCESS,PRINT_ACCESS,EMPLOYEE_ID,DATE_CREATED) VALUES(:NAME,:CATEGORY,:ROLE_ID,
      :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,:SERVE_ACCESS,:SCAN_ACCESS,:PRINT_ACCESS,:EMPLOYEE_ID,LOCALTIMESTAMP(2))`,
      accessArr
    );

    // await Promise.all(
    //   data.access.map(async (item) => {
    //     if(item?.NAME === 'Billing') console.log('Billing item ', {...item, id}) 

    //       // const bindAccess = Object.values({
    //       //   NAME: item.NAME,
    //       //   CATEGORY: item.CATEGORY,
    //       //   ROLE_ID: item.ROLE_ID,
    //       //   VIEW_ACCESS: item.VIEW_ACCESS,
    //       //   ADD_ACCESS: item.ADD_ACCESS,
    //       //   EDIT_ACCESS: item.EDIT_ACCESS,
    //       //   DELETE_ACCESS: item.DELETE_ACCESS,
    //       //   SERVE_ACCESS: item?.SERVE_ACCESS ?? 0,
    //       //   SCAN_ACCESS: item?.SCAN_ACCESS ?? 0,
    //       //   PRINT_ACCESS: item?.PRINT_ACCESS ?? 0,
    //       //   employeeId: id,
    //       // });
    //       const bindAccess = [item.NAME, item.CATEGORY, item.ROLE_ID, item.VIEW_ACCESS, item.ADD_ACCESS, item.EDIT_ACCESS,  item.DELETE_ACCESS, item?.SERVE_ACCESS,  item?.SCAN_ACCESS, item?.PRINT_ACCESS, id]
    //       try {
    //         await connection.execute(
    //           `insert into EMPLOYEE_ACCESS (NAME,CATEGORY,ROLE_ID,VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,
    //             DELETE_ACCESS,SERVE_ACCESS,SCAN_ACCESS,PRINT_ACCESS,EMPLOYEE_ID,DATE_CREATED) VALUES(:NAME,:CATEGORY,:ROLE_ID,
    //         :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,:SERVE_ACCESS,:SCAN_ACCESS,:PRINT_ACCESS,:EMPLOYEE_ID,LOCALTIMESTAMP(2))`,[item.NAME, item.CATEGORY, item.ROLE_ID, item.VIEW_ACCESS, item.ADD_ACCESS, item.EDIT_ACCESS,  item.DELETE_ACCESS, item?.SERVE_ACCESS,  item?.SCAN_ACCESS, item?.PRINT_ACCESS, id]
    //         )
    //       } catch (error) {
    //         console.log({error})
    //       }
         
    //     })
    // )

    // DELETE SCHEDULE FIRST
    await connection.execute(
      'DELETE FROM EMPLOYEE_SCHEDULE WHERE EMPLOYEE_ID=:1',
      [id],
    );
    // EMPLOYEE SCHEDULE UPDATE
    await Promise.all(
      data.schedule.map(async (item) => {
        await connection.execute(
          `insert into EMPLOYEE_SCHEDULE (TIME_FROM,TIME_TO,DAY,EMPLOYEE_ID,CREATED_BY_ID,CREATED_DATE) 
            VALUES(:1,:2,:3,:4,:5,LOCALTIMESTAMP(2))`,
          [item.time_from, item.time_to, item.day, id, item.createdById],
        );
      }),
    );

    // DELETE DUPLICATE
    await connection.execute(
      `delete from EMPLOYEE_ACCESS ea
      where rowid > (select min(rowid) from EMPLOYEE_ACCESS b
      where b.NAME = ea.NAME 
      AND b.EMPLOYEE_ID = ea.EMPLOYEE_ID
      AND b.DATE_CREATED < ea.DATE_CREATED
      AND b.EMPLOYEE_ID = :1)`,
      [id],
    );

    return responseSuccess(res, messages.generalMessage.success);
  } catch (err) {
    console.log(err);
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`);
  } finally {
    connection.close();
  }
};

export const getEmployees = async (req, res) => {
  const {
    id, page, rowsShown, searchTxt,
  } = req.body;
  const connection = await OracleDB.getConnection('hrpool');

  try {
    if (_.has(req.body, 'searchTxt')) {
      const result = await connection.execute(
        `select * from employees
        INNER JOIN employee_role ON employees.EMPLOYEE_ROLE_ID = employee_role.ID
        INNER JOIN departments ON employees.DEPARTMENT_ID = departments.ID
        where EMPLOYEES.CREATED_BY_ID=:1 AND LOWER(FIRST_NAME) LIKE LOWER(:2)
        OR LOWER(LAST_NAME) LIKE LOWER(:2)`,
        [id, `%${searchTxt}%`],
      );

      const count = result?.rows.length;
      const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS });
    }

    const result = await connection.execute(
      `select * from employees
      INNER JOIN employee_role ON employees.EMPLOYEE_ROLE_ID = employee_role.ID
      INNER JOIN departments ON employees.DEPARTMENT_ID = departments.ID
      where EMPLOYEES.CREATED_BY_ID=:1`,
      [id],
    );

    const count = result?.rows.length;
    const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
    return responseSuccess(res, { count, data, status: COMMON.SUCCESS });
  } catch (err) {
    console.log(err);
    return responseError(res, httpStatus.BAD_REQUEST, err);
  } finally {
    connection.close();
  }
};

export const createEmployeeAccesses = async (req, res) => {
  const data = req.body;

  const binds = data.map((item) => _.omit(item, ['CREATED_BY_ID', 'ID', 'DATE_CREATED']));

  try {
    const result = await multiConnDb(
      `insert into EMPLOYEE_ACCESS (EMPLOYEE_ID,ROLE_ID,NAME,CATEGORY,
        VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,DELETE_ACCESS,DATE_CREATED) VALUES(:employeeId,:ROLE_ID,:NAME,:CATEGORY,
        :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,LOCALTIMESTAMP(2))`,
      binds,
    );

    if (result?.rowsAffected) {
      return responseSuccess(res);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.accessManagement.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.accessManagement.Error);
  }
};

export const editEmployeeAccesses = async (req, res) => {
  const data = req.body;

  const getAccessManagement = data.filter((a) => !a.ID);

  if (!_.isEmpty(getAccessManagement)) {
    try {
      const result = await multiConnDb(
        `insert into EMPLOYEE_ACCESS (EMPLOYEE_ID,ROLE_ID,NAME,CATEGORY,
          VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,DELETE_ACCESS,DATE_CREATED) VALUES(:employeeId,:ROLE_ID,:NAME,:CATEGORY,
          :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,LOCALTIMESTAMP(2))`,
        getAccessManagement,
      );

      if (result?.rowsAffected) {
        return responseSuccess(res, messages.generalMessage.success);
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
    }
  }

  const binds2 = data.map((item) => _.omit(item, ['DATE_CREATED', 'employeeId', 'EMPLOYEE_ID']));

  try {
    const result = await multiConnDb(
      `UPDATE EMPLOYEE_ACCESS SET NAME=:NAME,CATEGORY=:CATEGORY,ROLE_ID=:ROLE_ID,VIEW_ACCESS=:VIEW_ACCESS,ADD_ACCESS=:ADD_ACCESS,
      EDIT_ACCESS=:EDIT_ACCESS,DELETE_ACCESS=:DELETE_ACCESS WHERE ID=:ID`,
      binds2,
    );

    if (result?.rowsAffected) {
      return responseSuccess(res);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const getEmployeeAccesses = async (req, res) => {
  try {
    const result = await connDb('select * from employee_access where EMPLOYEE_ID=:1', [req.body.employeeId]);

    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);    
  } catch (error) {
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);        
  }

};

export const getEmployeeDefaultAccesses = async (req, res) => {
  const {CREATED_BY_ID, ROLE_ID} = req.body
  try {
    const result = await connDb('SELECT * FROM ACCESS_MANAGEMENT am WHERE am.CREATED_BY_ID = :CREATED_BY_ID AND am.ROLE_ID = :ROLE_ID', [CREATED_BY_ID, ROLE_ID]);
    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);    
  } catch (error) {
    return responseError(res, httpStatus.FORBIDDEN, messages.generalMessage.Error);     
  }
};

export const createEmployeeAccessesManagement = async (req, res) => {
  const data = req.body;

  try {
    const result = await multiConnDb(
      `insert into access_management (CREATED_BY_ID,ROLE_ID,NAME,CATEGORY,
        VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,DELETE_ACCESS,SERVE_ACCESS,SCAN_ACCESS,PRINT_ACCESS,DATE_CREATED) VALUES(:CREATED_BY_ID,:ROLE_ID,:NAME,:CATEGORY,
        :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,:SERVE_ACCESS,:SCAN_ACCESS,:PRINT_ACCESS,LOCALTIMESTAMP(2))`,
      data,
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.accessManagement.Success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.accessManagement.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.accessManagement.Error);
  }
};

export const editEmployeeAccessesManagement = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');
  const data = req.body;
  const ids = data.filter((a) => a.ID).map((b) => b.ID);

  try {

    console.log({ids})
    await Promise.all(ids.map(async (id) => {
     await connection.execute(
        'DELETE FROM access_management WHERE ID=:1',
        [id],
      );
    })) 
      
    const accessArr = data.map((item) => ({CREATED_BY_ID:item.CREATED_BY_ID, ROLE_ID:item.ROLE_ID, NAME: item.NAME, CATEGORY:item.CATEGORY, VIEW_ACCESS:item.VIEW_ACCESS, ADD_ACCESS:item.ADD_ACCESS, EDIT_ACCESS:item.EDIT_ACCESS, DELETE_ACCESS:item.DELETE_ACCESS, SERVE_ACCESS:item.SERVE_ACCESS, SCAN_ACCESS:item.SCAN_ACCESS, PRINT_ACCESS:item.PRINT_ACCESS}))
  
    const result = await connection.executeMany(`insert into access_management (CREATED_BY_ID,ROLE_ID,NAME,CATEGORY,
      VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,DELETE_ACCESS,SERVE_ACCESS,SCAN_ACCESS,PRINT_ACCESS,DATE_CREATED) VALUES(:CREATED_BY_ID,:ROLE_ID,:NAME,:CATEGORY,
      :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,:SERVE_ACCESS,:SCAN_ACCESS,:PRINT_ACCESS,LOCALTIMESTAMP(2))`,accessArr )
  
      if (result?.rowsAffected) {
        return responseSuccess(res);
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);  
    
  } catch (error) {
    console.log({error})
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }


  // if (!_.isEmpty(getAccessManagement)) {
  //   try {
  //     const result = await multiConnDb(
  //       `insert into access_management (CREATED_BY_ID,ROLE_ID,NAME,CATEGORY,
  //         VIEW_ACCESS,ADD_ACCESS,EDIT_ACCESS,DELETE_ACCESS,SERVE_ACCESS,SCAN_ACCESS,PRINT_ACCESS,DATE_CREATED) VALUES(:CREATED_BY_ID,:ROLE_ID,:NAME,:CATEGORY,
  //         :VIEW_ACCESS,:ADD_ACCESS,:EDIT_ACCESS,:DELETE_ACCESS,:SERVE_ACCESS,:SCAN_ACCESS,:PRINT_ACCESS,LOCALTIMESTAMP(2))`,
  //       getAccessManagement,
  //     );

  //     if (result?.rowsAffected) {
  //       return responseSuccess(res);
  //     }
  //     return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  //   } catch (err) {
  //     return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  //   }
  // }

  // try {
  //   const result = await multiConnDb(
  //     `UPDATE ACCESS_MANAGEMENT SET NAME=:NAME,CATEGORY=:CATEGORY,ROLE_ID=:ROLE_ID,VIEW_ACCESS=:VIEW_ACCESS,ADD_ACCESS=:ADD_ACCESS,
  //     EDIT_ACCESS=:EDIT_ACCESS,DELETE_ACCESS=:DELETE_ACCESS,SERVE_ACCESS=:SERVE_ACCESS,SCAN_ACCESS=:SCAN_ACCESS,PRINT_ACCESS=:PRINT_ACCESS WHERE ID=:ID`,
  //     binds,
  //   );

  //   if (result?.rowsAffected) {
  //     return responseSuccess(res);
  //   }
  //   return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  // } catch (err) {
  //   return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  // }
};

export const createRooms = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');
  const data = req.body;
  const {
    CREATED_BY_ID, HEALTHCARE_FACILITY_ID, DEPARTMENT_ID, ROOM_TYPE_ID,
  } = data[0];

  // initial data
  const initialData = { deptCategories: null, deptItemTypes: null, deptItems: [] };
  try {
    // Check if room category is already been created
    const isDeptCategoryExist = await connection.execute(
      'select * from DEPARTMENT_CATEGORIES where NAME=\'Room Admission\' AND HEALTHCARE_FACILITY_ID=:1',
      [HEALTHCARE_FACILITY_ID],
    );

    const roomTypeName = await connection.execute('select * from ROOM_TYPES where ID=:1', [ROOM_TYPE_ID]);

    const isDeptItemTypesExist = await connection.execute('select * from DEPARTMENT_ITEM_TYPES where NAME=\'Room\' AND HEALTHCARE_FACILITY_ID=:1', [HEALTHCARE_FACILITY_ID]);

    if (!isDeptCategoryExist.rows[0]) {
      const bindsDeptCategory = Object.values({
        NAME: 'Room Admission',
        DESCRIPTION: 'Room Admission',
        CREATED_BY_ID,
        DEPARTMENT_ID,
        HEALTHCARE_FACILITY_ID,
      });

      const res = await connection.execute(
        'insert into DEPARTMENT_CATEGORIES (NAME,DESCRIPTION,CREATED_BY_ID,DEPARTMENT_ID,HEALTHCARE_FACILITY_ID,DATE_CREATED) VALUES(:1,:2,:3,:4,:5,LOCALTIMESTAMP(2))',
        bindsDeptCategory,
      );
      initialData.deptCategories = await getIdOfLastRow(res.lastRowid, 'DEPARTMENT_CATEGORIES');
    } else {
      initialData.deptCategories = isDeptCategoryExist.rows[0].ID;
    }

    if (!isDeptItemTypesExist.rows[0]) {
      const bindsDeptItemTypes = Object.values({
        NAME: 'Room',
        DESCRIPTION: 'Room',
        DEPARTMENT_ID,
        DEPARTMENT_CATEGORY_ID: initialData.deptCategories,
        HEALTHCARE_FACILITY_ID,
        CREATED_BY_ID,
      });

      const res = await connection.execute(
        'insert into DEPARTMENT_ITEM_TYPES (NAME,DESCRIPTION,DEPARTMENT_ID,DEPARTMENT_CATEGORY_ID,HEALTHCARE_FACILITY_ID,CREATED_BY_ID,DATE_CREATED) VALUES(:1,:2,:3,:4,:5,:6,LOCALTIMESTAMP(2))',
        bindsDeptItemTypes,
      );
      initialData.deptItemTypes = await getIdOfLastRow(res.lastRowid, 'DEPARTMENT_ITEM_TYPES');
    } else {
      initialData.deptItemTypes = isDeptItemTypesExist.rows[0].ID;
    }

    const bindsDeptItem = data.map((a) => ({
      NAME: a.BED_NAME,
      DESCRIPTION: `Room Type: ${roomTypeName.rows[0].NAME} - Room name: ${a.ROOM_NAME} - Floor: ${a.FLOOR_NUMBER}`,
      DEPARTMENT_ID,
      CREATED_BY_ID,
      LOCAL_PRICE: 100,
      FOREIGN_PRICE: 200,
      ITEM_CODE: null,
      IS_PAYMENT_FIRST: 1,
      DEPARTMENT_CATEGORY_ID: initialData.deptCategories,
      DEPARTMENT_ITEM_TYPES_ID: initialData.deptItemTypes,
      HEALTHCARE_FACILITY_ID,
    }));

    await Promise.all(
      bindsDeptItem.map(async (item) => {
        const bind = Object.values(item);
        const res = await connection.execute(
          `insert into DEPARTMENT_ITEM (NAME,DESCRIPTION,DEPARTMENT_ID,CREATED_BY_ID,LOCAL_PRICE,FOREIGN_PRICE,ITEM_CODE,IS_PAYMENT_FIRST,
        DEPARTMENT_CATEGORY_ID,DEPARTMENT_ITEM_TYPES_ID,HEALTHCARE_FACILITY_ID,DATE_CREATED)
           VALUES(:1,:2,:3,:4,:5,:6,:7,:8,
             :9,:10,:11,LOCALTIMESTAMP(2))`,
          bind,
        );
        const result = await connection.execute('select * from DEPARTMENT_ITEM where rowid=:id', [res.lastRowid]);
        initialData.deptItems.push({ name: result.rows[0].NAME, id: result.rows[0].ID });
      }),
    );

    const newData = data.map((a) => ({ ...a, DEPARTMENT_ITEM_ID: _.find(initialData.deptItems, { name: a.BED_NAME }).id }));

    await connection.executeMany(
      `insert into rooms (ROOM_NAME,BED_NUMBER,FLOOR_NUMBER,ROOM_TYPE_ID,CREATED_BY_ID,
        HEALTHCARE_FACILITY_ID,ROOM_NUMBER,DEPARTMENT_ID,BED_NAME,DEPARTMENT_ITEM_ID,DATE_CREATED) VALUES(:ROOM_NAME,:BED_NUMBER,:FLOOR_NUMBER,:ROOM_TYPE_ID,:CREATED_BY_ID,
          :HEALTHCARE_FACILITY_ID,:ROOM_NUMBER,:DEPARTMENT_ID,:BED_NAME,:DEPARTMENT_ITEM_ID,LOCALTIMESTAMP(2))`,
      newData,
    );

    return responseSuccess(res);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`);
  } finally {
    connection.close();
  }
};

export const editRooms = async (req, res) => {
  // create the connection
  const connection = await OracleDB.getConnection('hrpool');

  // destructure the data
  const data = req.body;

  const {  HEALTHCARE_FACILITY_ID, DEPARTMENT_ID, CREATED_BY_ID } = data[0];

  // filter the newly added rooms
  const newRooms = data.filter((a) => !a.ID);
  const existingRooms = data.filter((a) => a.ID);
  // console.log({newAddRooms:newRooms})
  // console.log({existingRooms})

  // const roomTypeName = await connection.execute('select * from ROOM_TYPES where ID=:1', [ROOM_TYPE_ID]);

  try {
    // Get the room types data using the ids
  const roomTypeIds = Object.keys(_.groupBy(data, 'ROOM_TYPE_ID'))
  const roomTypes =  await Promise.all(roomTypeIds.map(async (roomTypeId) => {
    const result = await await connection.execute('select * from ROOM_TYPES where ID=:1', [roomTypeId])
    return result.rows[0]
  }))

  // console.log({roomTypeIds})



  // add the new rooms 
  if (!_.isEmpty(newRooms)) {

    // get the department category
    const departmentCategory = await connection.execute(
      'select * from DEPARTMENT_CATEGORIES where NAME=\'Room Admission\' AND HEALTHCARE_FACILITY_ID=:1',
      [HEALTHCARE_FACILITY_ID],
    );


    // get the department type
    const departmentType = await connection.execute('select * from DEPARTMENT_ITEM_TYPES where NAME=\'Room\' AND HEALTHCARE_FACILITY_ID=:1', [HEALTHCARE_FACILITY_ID]);


  // initial data
  const initialData = { deptCategories: departmentCategory.rows[0], deptItemTypes: departmentType.rows[0], deptItems: [] }
  // console.log({initialData})

  // prepare the department items for the new rooms
  const bindsDeptItem = newRooms.map((a) => {
    const roomType = roomTypes.find((type) => type.ID === a.ROOM_TYPE_ID)
    return ({
    NAME: a.BED_NAME,
    DESCRIPTION: `Room Type: ${roomType?.NAME} - Room name: ${a.ROOM_NAME} - Floor: ${a.FLOOR_NUMBER}`,
    DEPARTMENT_ID,
    CREATED_BY_ID,
    LOCAL_PRICE: 100,
    FOREIGN_PRICE: 200,
    ITEM_CODE: null,
    IS_PAYMENT_FIRST: 1,
    DEPARTMENT_CATEGORY_ID: initialData.deptCategories.ID,
    DEPARTMENT_ITEM_TYPES_ID: initialData.deptItemTypes.ID,
    HEALTHCARE_FACILITY_ID,
  })
})

// console.log({newDepartmentItems: bindsDeptItem})


// add the new department items
  await Promise.all(
    bindsDeptItem.map(async (item) => {
      const bind = Object.values(item);
      const res = await connection.execute(
        `insert into DEPARTMENT_ITEM (NAME,DESCRIPTION,DEPARTMENT_ID,CREATED_BY_ID,LOCAL_PRICE,FOREIGN_PRICE,ITEM_CODE,IS_PAYMENT_FIRST,
      DEPARTMENT_CATEGORY_ID,DEPARTMENT_ITEM_TYPES_ID,HEALTHCARE_FACILITY_ID,DATE_CREATED)
         VALUES(:1,:2,:3,:4,:5,:6,:7,:8,
           :9,:10,:11,LOCALTIMESTAMP(2))`,
        bind,
      );
      const result = await connection.execute('select * from DEPARTMENT_ITEM where rowid=:id', [res.lastRowid]);
      initialData.deptItems.push({ name: result.rows[0].NAME, id: result.rows[0].ID });
    }),
  );


  // add the department items ids to the new rooms data
  const newData = newRooms.map((a) => ({ ...a, DEPARTMENT_ITEM_ID: _.find(initialData.deptItems, { name: a.BED_NAME }).id }));

  // add the new rooms
  await connection.executeMany(
    `insert into rooms (BED_NAME, BED_NUMBER, CREATED_BY_ID, DEPARTMENT_ID, FLOOR_NUMBER, HEALTHCARE_FACILITY_ID, ROOM_NAME,ROOM_NUMBER, ROOM_TYPE_ID, DEPARTMENT_ITEM_ID, DATE_CREATED) VALUES(:BED_NAME, :BED_NUMBER, :CREATED_BY_ID, :DEPARTMENT_ID, :FLOOR_NUMBER, :HEALTHCARE_FACILITY_ID, :ROOM_NAME, :ROOM_NUMBER, :ROOM_TYPE_ID, :DEPARTMENT_ITEM_ID,LOCALTIMESTAMP(2))`,
    newData,
  );
  }

  // Edit
    // prepare the updated department items
    const bindsDeptItem = existingRooms.map((a) => {
      const roomType = roomTypes.find((type) => type.ID === a.ROOM_TYPE_ID)
     return ({
      NAME: a.BED_NAME,
      DESCRIPTION: `Room Type: ${roomType.NAME} - Room name: ${a.ROOM_NAME} - Floor: ${a.FLOOR_NUMBER}`,
      ID: a.DEPARTMENT_ITEM_ID,
    })
  });

  // console.log({updatedTypes : bindsDeptItem})

  // update the department items
    await Promise.all(
      bindsDeptItem.map(async (item) => {
        const bind = Object.values(item);
        await connection.execute('UPDATE DEPARTMENT_ITEM SET NAME=:1,DESCRIPTION=:2 WHERE ID=:3', bind);
      }),
    );


    // prepare the updated rooms
    const bindsRoom = existingRooms.map((a) => ({
      ROOM_NAME: a.ROOM_NAME,
      BED_NUMBER: a.BED_NUMBER,
      FLOOR_NUMBER: a.FLOOR_NUMBER,
      ROOM_TYPE_ID: a.ROOM_TYPE_ID,
      ROOM_NUMBER: a.ROOM_NUMBER,
      BED_NAME: a.BED_NAME,
      DEPARTMENT_ITEM_ID: a.DEPARTMENT_ITEM_ID,
      ID: a.ID,
    }));

    // console.log({updatedRooms : bindsRoom})


    // update the rooms
    await connection.executeMany(
      `UPDATE ROOMS SET ROOM_NAME=:ROOM_NAME,BED_NUMBER=:BED_NUMBER,FLOOR_NUMBER=:FLOOR_NUMBER,
      ROOM_TYPE_ID=:ROOM_TYPE_ID,ROOM_NUMBER=:ROOM_NUMBER,BED_NAME=:BED_NAME,DEPARTMENT_ITEM_ID=:DEPARTMENT_ITEM_ID WHERE ID=:ID`,
      bindsRoom,
    );

    return responseSuccess(res, messages.generalMessage.success);
    
  } catch (err) {
    console.log('ERR', err);
    return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`);
  } finally {
    // close the connection
    connection.close();
  }
};

export const getRooms = async (req, res) => {
  try {
    const result = await connDb(
      `SELECT rm.ID,rm.FLOOR_NUMBER,rm.BED_NAME,rm.BED_NUMBER,rm.CREATED_BY_ID,rm.DEPARTMENT_ID,
      rm.DEPARTMENT_ITEM_ID,rm.ROOM_NAME,rm.ROOM_TYPE_ID,rm.ROOM_NUMBER,rm.HEALTHCARE_FACILITY_ID from rooms rm
      INNER JOIN HOSPITAL_ADMINS ON rm.CREATED_BY_ID = HOSPITAL_ADMINS.ID
      INNER JOIN departments ON rm.DEPARTMENT_ID = departments.ID
      INNER JOIN ROOM_TYPES ON rm.ROOM_TYPE_ID = ROOM_TYPES.ID
      INNER JOIN HEALTHCARE_FACILITY ON rm.HEALTHCARE_FACILITY_ID = HEALTHCARE_FACILITY.ID
      where rm.CREATED_BY_ID=:1`,
      [req.body.userId],
    );

    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createRole = async (req, res) => {
  const data = req.body;
  const binds = Object.values(data);
  console.log('binds', binds);
  try {
    const result = await connDb('insert into employee_role (NAME,DETAILS,HEALTHCARE_FACILITY_ID) VALUES(:1,:2,:3)', binds);

    if (result?.rowsAffected) {
      return responseSuccess(res);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const updateRole = async (req, res) => {
const {name, details, id}  = req.body
  try {
    const result = await connDb('update employee_role set name=:name, details=:details where id=:id', [name, details, id]);

    if (result?.rowsAffected) {
      return responseSuccess(res, {status: COMMON.SUCCESS});
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createEmployeeSchedule = async (req, res) => {
  const data = req.body;
  console.log('start', data);
  try {
    const result = await multiConnDb(
      'insert into EMPLOYEE_SCHEDULE (TIME_FROM,TIME_TO,DAY,EMPLOYEE_ID,CREATED_BY_ID,CREATED_DATE) VALUES(:time_from,:time_to,:day,:employeeId,:createdById,LOCALTIMESTAMP(2))',
      data,
    );
    console.log(data, result, 'create');

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const editEmployeeSchedule = async (req, res) => {
  const data = req.body;
  console.log('res', data);

  const employeeScheduleArr = data.filter((a) => !a.ID);
  if (!_.isEmpty(employeeScheduleArr)) {
    try {
      const result = await multiConnDb(
        'insert into EMPLOYEE_SCHEDULE (TIME_FROM,TIME_TO,DAY,EMPLOYEE_ID,CREATED_BY_ID,CREATED_DATE) VALUES(:time_from,:time_to,:day,:employeeId,:createdById,LOCALTIMESTAMP(2))',
        data,
      );

      if (result?.rowsAffected) {
        return responseSuccess(res, messages.generalMessage.success);
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
    }
  }

  const newData = data.map((item) => _.omit(item, ['createdById']));

  try {
    const result = await multiConnDb(
      'UPDATE EMPLOYEE_SCHEDULE SET TIME_FROM=:time_from,TIME_TO=:time_to,DAY=:day WHERE ID=:ID',
      newData,
    );

    console.log('res', result);

    if (result?.rowsAffected) {
      return responseSuccess(res);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createInsurance = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');

  const data = req.body;
  const {
    insuranceCompany, description, createdById, healthGroupId, insuranceTypes,
  } = req.body;

  const insuranceObj = Object.values({
    insuranceCompany, description, createdById, healthGroupId,
  });
  if (_.has(data, 'id')) {
    const updateInsuranceObj = Object.values({ insuranceCompany, description, id: data.id });
    const currentIt = await connDb('select * from INSURANCE_TYPE where INSURANCE_ID=:1', [data.id]);

    try {
      await connection.execute(
        'UPDATE INSURANCE SET INSURANCE_COMPANY=:1,DESCRIPTION=:2 WHERE ID=:3',
        updateInsuranceObj,
      );
      // REMOVE
      await Promise.all(
        _.map(currentIt.rows, async (i) => {
          if (_.isEmpty(_.find(data.insuranceTypes, { insurance_id: i.ID }))) {
            await connection.execute('delete from INSURANCE_TYPE where ID=:1', [i.ID]);
          }
        }),
      );

      await Promise.all(
        insuranceTypes.map(async (item) => {
          if (item.insurance_id) {
            await connection.execute(
              'UPDATE INSURANCE_TYPE SET INSURANCE_TYPE=:1,ADDITIONAL_DETAILS=:2,STATUS=:3 WHERE ID=:4',
              [item.insuranceType, item.additionalDetails, item.status, item.insurance_id],
            );
          } else {
            const bind = Object.values(item);
            await connection.execute(
              `insert into INSURANCE_TYPE (INSURANCE_TYPE,ADDITIONAL_DETAILS,STATUS,
            CREATED_BY_ID,HEALTHCARE_GROUP_ID,INSURANCE_ID,DATE_CREATED)
            VALUES(:1,:2,:3,${createdById},
            ${healthGroupId},${data.id},LOCALTIMESTAMP(2))`,
              bind,
            );
          }
        }),
      );

      return responseSuccess(res, messages.generalMessage.success);
    } catch (err) {
      console.log(err.message);
      return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`);
    } finally {
      connection.close();
    }
  } else {
    // CREATE
    try {
      const insurance = await connection.execute(
        `insert into INSURANCE (INSURANCE_COMPANY,DESCRIPTION,CREATED_BY_ID,HEALTHCARE_GROUP_ID,DATE_CREATED)
      VALUES(:1,:2,:3,:4,LOCALTIMESTAMP(2))`,
        insuranceObj,
      );

      const insuranceResult = await connection.execute('select * from INSURANCE where rowid=:id', [insurance.lastRowid]);
      const insuranceId = insuranceResult.rows[0].ID;
      await connection.executeMany(
        `insert into INSURANCE_TYPE (INSURANCE_TYPE,ADDITIONAL_DETAILS,STATUS,
        CREATED_BY_ID,HEALTHCARE_GROUP_ID,INSURANCE_ID,DATE_CREATED)
        VALUES(:insuranceType,:additionalDetails,:status,${createdById},${healthGroupId},${insuranceId},LOCALTIMESTAMP(2))`,
        insuranceTypes,
      );
      return responseSuccess(res, messages.generalMessage.success);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`);
    } finally {
      connection.close();
    }
  }
};

export const setCompany = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');
  const data = req.body;
  const {
    companyName, additionalDetails, createdById, healthGroupId, id,
  } = data[0];
  if (id) {
    const currentCit = await connection.execute('select * from COMPANY_INSURANCE_TYPES where COMPANY_ID=:1', [id]);
    try {
      // UPDATE COMPANY
      await connection.execute('UPDATE COMPANY SET COMPANY_NAME=:1,ADDITIONAL_DETAILS=:2 where ID=:3', [
        companyName,
        additionalDetails,
        id,
      ]);

      // REMOVE
      await Promise.all(
        _.map(currentCit.rows, async (i) => {
          if (_.isEmpty(_.find(data, { citId: i.ID }))) {
            await connection.execute('delete from COMPANY_INSURANCE_TYPES where ID=:1', [i.ID]);
          }
        }),
      );

      await Promise.all(
        _.map(data, async (item) => {
          if (item.citId) {
            // UPDATE
            await connection.execute(
              'UPDATE COMPANY_INSURANCE_TYPES SET DISCOUNT=:1,INSURANCE_ID=:2 WHERE INSURANCE_TYPE_ID=:3',
              [item.discount, item.insurance_id, item.insurance_type_id],
            );
          } else {
            // CREATE
            await connection.execute(
              `insert into COMPANY_INSURANCE_TYPES (DISCOUNT,INSURANCE_TYPE_ID,INSURANCE_ID,
            CREATED_BY_ID,HEALTHCARE_GROUP_ID,COMPANY_ID,DATE_CREATED)
            VALUES(:1,:2,:3,${createdById},${healthGroupId},${id},LOCALTIMESTAMP(2))`,
              [item.discount, item.insurance_type_id, item.insurance_id],
            );
          }
        }),
      );
      return responseSuccess(res, messages.generalMessage.success);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${err.message}`);
    } finally {
      connection.close();
    }
  } else {
    // CREATE
    try {
      const companyObj = Object.values({
        companyName, additionalDetails, createdById, healthGroupId,
      });

      const companyInsObj = _.map(data, (item) => _.pick(item, ['discount', 'insurance_id', 'insurance_type_id']));

      const company = await connection.execute(
        `insert into COMPANY (COMPANY_NAME,ADDITIONAL_DETAILS,CREATED_BY_ID,HEALTHCARE_GROUP_ID,DATE_CREATED)
      VALUES(:1,:2,:3,:4,LOCALTIMESTAMP(2))`,
        companyObj,
      );
      const companyRes = await connection.execute('select * from COMPANY where rowid=:id', [company.lastRowid]);
      const companyId = companyRes.rows[0].ID;

      const result = await connection.executeMany(
        `insert into COMPANY_INSURANCE_TYPES (DISCOUNT,INSURANCE_TYPE_ID,INSURANCE_ID,
        CREATED_BY_ID,HEALTHCARE_GROUP_ID,COMPANY_ID,DATE_CREATED)
        VALUES(:discount,:insurance_type_id,:insurance_id,${createdById},${healthGroupId},${companyId},LOCALTIMESTAMP(2))`,
        companyInsObj,
      );
      if (result.rowsAffected) {
        return responseSuccess(res, messages.generalMessage.success);
      }
      return responseError(res, httpStatus.BAD_REQUEST, `${messages.generalMessage.Error}: ${result}`);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, err);
    } finally {
      connection.close();
    }
  }
};

export const getInsurance = async (req, res) => {
  try {
    const result = await connDb(
      `SELECT i.ID,it.ID AS INSURANCE_ID,i.INSURANCE_COMPANY,i.DESCRIPTION,
      i.CREATED_BY_ID,i.HEALTHCARE_GROUP_ID,it.INSURANCE_TYPE,it.ADDITIONAL_DETAILS,it.STATUS FROM INSURANCE i
      INNER JOIN INSURANCE_TYPE it ON it.INSURANCE_ID = i.ID WHERE i.CREATED_BY_ID = :1`,
      [req.body.id],
    );

    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, { data, status: COMMON.SUCCESS });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, err);
  }
};

export const getInsuranceList = async (req, res) => {
  const { page, rowsShown, searchTxt } = req.body;
  if (_.has(req.body, 'searchTxt')) {
    try {
      const result = await connDb(
        `SELECT i.ID,it.ID AS INSURANCE_ID,i.INSURANCE_COMPANY,i.DESCRIPTION,
        i.CREATED_BY_ID,i.HEALTHCARE_GROUP_ID,it.INSURANCE_TYPE,it.ADDITIONAL_DETAILS,it.STATUS FROM INSURANCE i
        INNER JOIN INSURANCE_TYPE it ON it.INSURANCE_ID = i.ID 
        WHERE i.CREATED_BY_ID = :1 AND LOWER(i.INSURANCE_COMPANY) LIKE LOWER(:2)`,
        [req.body.id, `%${searchTxt}%`],
      );
      if (result?.rows) {
        const count = result?.rows.length;
        const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
        return responseSuccess(res, { count, data, status: COMMON.SUCCESS });
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, err);
    }
  }

  try {
    const result = await connDb(
      `SELECT i.ID,it.ID AS INSURANCE_ID,i.INSURANCE_COMPANY,i.DESCRIPTION,
      i.CREATED_BY_ID,i.HEALTHCARE_GROUP_ID,it.INSURANCE_TYPE,it.ADDITIONAL_DETAILS,it.STATUS FROM INSURANCE i
      INNER JOIN INSURANCE_TYPE it ON it.INSURANCE_ID = i.ID WHERE i.CREATED_BY_ID = :1`,
      [req.body.id],
    );

    if (result?.rows) {
      const count = result?.rows.length;
      const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, err);
  }
};

export const getCompany = async (req, res) => {
  try {
    const result = await connDb(
      `SELECT c.ID,cit.ID AS CIT_ID,c.COMPANY_NAME,c.ADDITIONAL_DETAILS,
      c.CREATED_BY_ID,c.HEALTHCARE_GROUP_ID,cit.INSURANCE_ID,cit.COMPANY_ID,cit.DISCOUNT,
      cit.INSURANCE_TYPE_ID,it.INSURANCE_TYPE,i.INSURANCE_COMPANY,it.STATUS FROM COMPANY c
      INNER JOIN COMPANY_INSURANCE_TYPES cit ON cit.COMPANY_ID = c.ID
      LEFT JOIN INSURANCE_TYPE it ON it.ID = cit.INSURANCE_TYPE_ID
      LEFT JOIN INSURANCE i ON i.ID = cit.INSURANCE_ID
      WHERE c.CREATED_BY_ID =:1 AND it.STATUS = 1 AND cit.INSURANCE_TYPE_ID IS NOT NULL`,
      [req.body.id],
    );
    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, { data, status: COMMON.SUCCESS });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const getCompanyList = async (req, res) => {
  const { page, rowsShown, searchTxt } = req.body;

  if (_.has(req.body, 'searchTxt')) {
    try {
      const result = await connDb(
        `SELECT * FROM COMPANY c WHERE c.CREATED_BY_ID =:1
        AND LOWER(c.COMPANY_NAME) LIKE LOWER(:2)`,
        [req.body.id, `%${searchTxt}%`],
      );
      if (result?.rows) {
        const count = result?.rows.length;
        const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
        return responseSuccess(res, { count, data, status: COMMON.SUCCESS });
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, err);
    }
  }

  try {
    const result = await connDb('SELECT * FROM COMPANY c WHERE c.CREATED_BY_ID =:1', [req.body.id]);
    if (result?.rows) {
      const count = result?.rows.length;
      const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
      return responseSuccess(res, { count, data, status: COMMON.SUCCESS });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const setTimeoutStatus = async (req, res) => {
  const data = req.body;
  const newBinds = Object.values(data);

  // UPDATE
  if (_.has(data, 'ID')) {
    try {
      const result = await connDb('UPDATE STATUS_TIMEOUT SET TIME=:1,STATUS=:2 WHERE ID=:3', newBinds);
      if (result?.rowsAffected) {
        return responseSuccess(res, messages.generalMessage.success);
      }
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
    } catch (err) {
      return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
    }
  }
  // CREATE
  try {
    const result = await connDb(
      'insert into STATUS_TIMEOUT (HEALTHCARE_FACILITY_ID,HEALTHCARE_GROUP_ID,TYPE,TIME,STATUS,DATE_CREATED ) VALUES(:1,:2,:3,:4,:5,LOCALTIMESTAMP(2))',
      newBinds,
    );
    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createDepartment = async (req, res) => {
  const {
    name, description, numberOfFloors, healthCareFacilityId, createdBy,
  } = req.body;
  try {
    const result = await connDb(
      `INSERT INTO DEPARTMENTS
        (
          NAME,
          DESCRIPTION,
          NUMBER_OF_FLOORS,
          HEALTHCARE_FACILITY_ID,
          CREATED_BY_ID,
          DATE_CREATED 
        ) 
        VALUES
        (
          :1,
          :2,
          :3,
          :4,
          :5,
          LOCALTIMESTAMP(2)
        )`,
      [name, description, numberOfFloors, healthCareFacilityId, createdBy],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const getDepartmentsCategories = async (req, res) => {
  const { HEALTHCARE_FACILITY_ID, page, rowsShown, searchTxt } = req.body;

  let query = '';
  let dependencies = [];

  if (_.has(req.body, 'searchTxt')) {
    query = 'SELECT * FROM DEPARTMENT_CATEGORIES dc INNER JOIN DEPARTMENTS d ON dc.DEPARTMENT_ID = d.ID WHERE dc.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID AND LOWER(dc.NAME) LIKE LOWER(:SEARCH_TEXT)';
    dependencies = [HEALTHCARE_FACILITY_ID, `%${searchTxt}%`];
  } else {
    query = 'SELECT * FROM DEPARTMENT_CATEGORIES dc INNER JOIN DEPARTMENTS d ON dc.DEPARTMENT_ID = d.ID WHERE dc.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID';
    dependencies = [HEALTHCARE_FACILITY_ID];
  }

  try {
    const result = await connDb(query, dependencies);
    if (result?.rows) {
      const count = result?.rows.length;
      const data = result.rows.slice(page * rowsShown, page * rowsShown + rowsShown);
      return responseSuccess(res, {
        count,
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, result);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, err);
  }
};

export const getCategoriesItems = async (req, res) => {
  const { CREATED_BY_ID, HEALTHCARE_FACILITY_ID } = req.body;
  try {
    const result = await connDb(
      'SELECT dit.*, dc.NAME, d.NAME FROM DEPARTMENT_ITEM_TYPES dit INNER JOIN DEPARTMENT_CATEGORIES dc ON dit.DEPARTMENT_CATEGORY_ID = dc.ID INNER JOIN DEPARTMENTS d ON dit.DEPARTMENT_ID = d.ID WHERE dit.CREATED_BY_ID = :CREATED_BY_ID AND dit.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID',
      [CREATED_BY_ID, HEALTHCARE_FACILITY_ID],
    );

    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const updateDepartment = async (req, res) => {
  const {
    id, name, description, numberOfFloors, healthCareFacilityId, createdBy,
  } = req.body;

  try {
    const result = await connDb(
      `UPDATE DEPARTMENTS
      SET NAME = :1,
        DESCRIPTION = :2,
        NUMBER_OF_FLOORS = :3,
        HEALTHCARE_FACILITY_ID = :4,
        CREATED_BY_ID = :5,
        DATE_CREATED = LOCALTIMESTAMP(2)
      WHERE ID = :6`,
      [name, description, numberOfFloors, healthCareFacilityId, createdBy, id],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createDepartmentCategory = async (req, res) => {
  const {
    name, description, departmentId, healthCareFacilityId, createdBy,
  } = req.body;

  try {
    const result = await connDb(
      `INSERT INTO DEPARTMENT_CATEGORIES
       (
          NAME,
          DESCRIPTION,
          DEPARTMENT_ID,
          HEALTHCARE_FACILITY_ID,
          CREATED_BY_ID,
          DATE_CREATED
        ) 
        VALUES
        (
          :1,
          :2,
          :3,
          :4,
          :5,
          LOCALTIMESTAMP(2)
        )`,
      [name, description, departmentId, healthCareFacilityId, createdBy],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const updateDepartmentCategory = async (req, res) => {
  const {
    id, name, description, departmentId, healthCareFacilityId, createdBy,
  } = req.body;
  console.log(name, description, departmentId, healthCareFacilityId, createdBy, id);
  try {
    const result = await connDb(
      `UPDATE DEPARTMENT_CATEGORIES 
        SET NAME = :1,
        DESCRIPTION = :2,
        DEPARTMENT_ID = :3,
        HEALTHCARE_FACILITY_ID = :4,
        CREATED_BY_ID = :5,
        DATE_CREATED = LOCALTIMESTAMP(2)
        WHERE ID = :6`,
      [name, description, departmentId, healthCareFacilityId, createdBy, id],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createDepartmentItemType = async (req, res) => {
  const {
    name, description, departmentId, departmentCategoryId, healthCareFacilityId, createdBy,
  } = req.body;

  try {
    const result = await connDb(
      `INSERT INTO DEPARTMENT_ITEM_TYPES
       (
          NAME,
          DESCRIPTION,
          DEPARTMENT_ID,
          DEPARTMENT_CATEGORY_ID,
          HEALTHCARE_FACILITY_ID,
          CREATED_BY_ID,
          DATE_CREATED
        ) 
        VALUES
        (
          :1,
          :2,
          :3,
          :4,
          :5,
          :6,
          LOCALTIMESTAMP(2)
        )`,
      [name, description, departmentId, departmentCategoryId, healthCareFacilityId, createdBy],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const updateDepartmentItemType = async (req, res) => {
  const {
    id, name, description, departmentId, departmentCategoryId, healthCareFacilityId, createdBy,
  } = req.body;

  try {
    const result = await connDb(
      `UPDATE DEPARTMENT_ITEM_TYPES 
        SET NAME = :1,
        DESCRIPTION = :2,
        DEPARTMENT_ID = :3,
        DEPARTMENT_CATEGORY_ID = :4,
        HEALTHCARE_FACILITY_ID = :5,
        CREATED_BY_ID = :6,
        DATE_CREATED = LOCALTIMESTAMP(2)
      WHERE ID = :7`,
      [name, description, departmentId, departmentCategoryId, healthCareFacilityId, createdBy, id],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const createDepartmentItem = async (req, res) => {
  const {
    name,
    description,
    departmentId,
    departmentCategoryId,
    departmentItemTypesId,
    localPrice,
    foreignPrice,
    itemCode,
    isPaymentFirst,
    healthCareFacilityId,
    createdBy,
  } = req.body;

  try {
    const result = await connDb(
      `INSERT INTO DEPARTMENT_ITEM
      (
         NAME,
         DESCRIPTION,
         DEPARTMENT_ID,
         DEPARTMENT_CATEGORY_ID,
         DEPARTMENT_ITEM_TYPES_ID,
         LOCAL_PRICE,
         FOREIGN_PRICE,
         ITEM_CODE,
         IS_PAYMENT_FIRST,         
         HEALTHCARE_FACILITY_ID,
         CREATED_BY_ID,
         DATE_CREATED
       ) 
       VALUES
       (
         :1,
         :2,
         :3,
         :4,
         :5,
         :6,
         :7,
         :8,
         :9,
         :10,
         :11,
         LOCALTIMESTAMP(2)
       )`,
      [
        name,
        description,
        departmentId,
        departmentCategoryId,
        departmentItemTypesId,
        localPrice,
        foreignPrice,
        itemCode,
        isPaymentFirst,
        healthCareFacilityId,
        createdBy,
      ],
    );

    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const updateDepartmentItem = async (req, res) => {
  const {
    CREATED_BY_ID,
    DEPARTMENT_CATEGORY_ID,
    DEPARTMENT_ID,
    DEPARTMENT_ITEM_TYPES_ID,
    DESCRIPTION,
    FOREIGN_PRICE,
    HEALTHCARE_FACILITY_ID,
    IS_PAYMENT_FIRST,
    ITEM_CODE,
    LOCAL_PRICE,
    NAME,
    ID,
  } = req.body;

  try {
    const result = await connDb(
      `UPDATE department_item
        SET
          created_by_id = :CREATED_BY_ID,
          department_category_id = :DEPARTMENT_CATEGORY_ID,
          department_id = :DEPARTMENT_ID,
          department_item_types_id = :DEPARTMENT_ITEM_TYPES_ID,
          description = :DESCRIPTION,
          foreign_price = :FOREIGN_PRICE,
          healthcare_facility_id = :HEALTHCARE_FACILITY_ID,
          is_payment_first = :IS_PAYMENT_FIRST,
          item_code = :ITEM_CODE,
          local_price = :LOCAL_PRICE,
          name = :NAME
      WHERE ID = :ID`,
      [
        CREATED_BY_ID,
        DEPARTMENT_CATEGORY_ID,
        DEPARTMENT_ID,
        DEPARTMENT_ITEM_TYPES_ID,
        DESCRIPTION,
        FOREIGN_PRICE,
        HEALTHCARE_FACILITY_ID,
        IS_PAYMENT_FIRST,
        ITEM_CODE,
        LOCAL_PRICE,
        NAME,
        ID,
      ],
    );

    // if (result?.rowsAffected) {
    //   let rowId = result.lastRowid

    //   let result2 = await connDb(`select * from DEPARTMENT_ITEM where rowid=:id`, [rowId])

    //   if (result2?.rows) {
    //     let data = result2.rows

    //     return responseSuccess(res, {
    //       data,
    //       status: COMMON.SUCCESS,
    //     })
    //   } else {
    //     return responseError(
    //       res,
    //       httpStatus.BAD_REQUEST,
    //       `Did not find entry with rowid=${rowId} in DEPARTMENT_ITEM table.`,
    //     )
    //   }
    // } else {
    //   return responseError(res, httpStatus.BAD_REQUEST, `No rows affected by UPDATE.`)
    // }
    if (result?.rowsAffected) {
      return responseSuccess(res, messages.generalMessage.success);
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const getStaticDataByTypeName = async (req, res) => {
  const { TYPE,HEALTHCARE_FACILITY_ID } = req.body;
  try {
    const result = await connDb(
      'SELECT * FROM STATIC_DATA sd WHERE sd.TYPE = :1 and sd.HEALTHCARE_FACILITY_ID=:2',
      [TYPE, HEALTHCARE_FACILITY_ID],
    );

    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
};

export const getBillableItems = async (req, res) => {
  const {
    departmentId, categoryId, departmentItemId, healthCareFacilityId,
  } = req.body;

  let query = '';
  let dependencies = [];

  if (_.has(req.body, 'departmentId')) {
    query = 'SELECT bi.* FROM BILLABLE_ITEMS bi INNER JOIN DEPARTMENT_ITEM di ON bi.DEPARTMENT_ITEM_ID = di.ID INNER JOIN DEPARTMENTS d ON di.DEPARTMENT_ID = d.ID WHERE d.ID = :1 AND bi.HEALTHCARE_FACILITY_ID = :2';
    dependencies = [departmentId, healthCareFacilityId];
  } else if (_.has(req.body, 'categoryId')) {
    query = 'SELECT bi.* FROM BILLABLE_ITEMS bi INNER JOIN DEPARTMENT_ITEM di ON bi.DEPARTMENT_ITEM_ID = di.ID INNER JOIN DEPARTMENT_CATEGORIES dc ON di.DEPARTMENT_CATEGORY_ID = dc.ID WHERE dc.ID = :1 AND bi.HEALTHCARE_FACILITY_ID = :2';
    dependencies = [categoryId, healthCareFacilityId];
  } else if (_.has(req.body, 'departmentItemId')) {
    query = 'SELECT bi.* FROM BILLABLE_ITEMS bi INNER JOIN DEPARTMENT_ITEM di ON bi.DEPARTMENT_ITEM_ID = di.ID INNER JOIN DEPARTMENT_ITEM_TYPES dit ON di.DEPARTMENT_ITEM_TYPES_ID = dit.ID WHERE dit.ID = :1 AND bi.HEALTHCARE_FACILITY_ID = :2';
    dependencies = [departmentItemId, healthCareFacilityId];
  }

  try {
    const result = await connDb(query, dependencies);
    if (result?.rows) {
      const data = result.rows;
      return responseSuccess(res, {
        data,
        status: COMMON.SUCCESS,
      });
    }
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error, err);
  }
}


export const deleteBeds = async (req, res) => {
  const connection = await OracleDB.getConnection('hrpool');

  const { ROOM, TYPE } = req.body;
  const {HEALTHCARE_FACILITY_ID, DEPARTMENT_ID, FLOOR_NUMBER, ROOM_NAME, ROOM_TYPE_ID, ID, DEPARTMENT_ITEM_ID} = ROOM[0]
  try {
    const roomNameFilter = TYPE === 'FLOOR' ? '' : ' AND r.ROOM_TYPE_ID= :ROOM_TYPE_ID AND r.ROOM_NAME = :ROOM_NAME '
    const dependencies = [HEALTHCARE_FACILITY_ID, DEPARTMENT_ID, FLOOR_NUMBER]
    if(TYPE !== 'FLOOR') {
      dependencies.push(ROOM_TYPE_ID)
      dependencies.push(ROOM_NAME)
    }
    console.log({TYPE})
    console.log({roomNameFilter})
    console.log({dependencies})

    
    const result =  await connection.execute(
      `SELECT DISTINCT r.*, d.NAME AS DEPARTMENT_NAME, rt.NAME AS ROOM_TYPE_NAME, rt.COLOR  FROM ROOMS r 
      INNER JOIN DEPARTMENTS d ON r.DEPARTMENT_ID = d.ID
      INNER JOIN ROOM_TYPES rt ON r.ROOM_TYPE_ID = rt.ID
      LEFT  JOIN (SELECT * FROM BILLABLE_ITEMS bi2 WHERE bi2.DATE_ASSIGNED = (SELECT MAX(bi3.DATE_ASSIGNED) AS max_date FROM BILLABLE_ITEMS bi3
      WHERE bi3.DEPARTMENT_ITEM_ID = bi2.DEPARTMENT_ITEM_ID GROUP BY DEPARTMENT_ITEM_ID)) bi ON r.DEPARTMENT_ITEM_ID = bi.DEPARTMENT_ITEM_ID 
      WHERE r.HEALTHCARE_FACILITY_ID = :HEALTHCARE_FACILITY_ID
      AND d.ID = :DEPARTMENT_ID AND r.FLOOR_NUMBER = :FLOOR_NUMBER ${roomNameFilter}  
      AND (bi.ID IS NULL OR (bi.ID IS NOT NULL AND bi.DATE_UNASSIGNED IS NOT NULL))`,
      dependencies
    );

    if(result?.rows && TYPE === 'BED'){
      if (result?.rows?.length > 0) {
        connection.executeMany
        await connection.execute(`DELETE FROM DEPARTMENT_ITEM di WHERE di.ID=:1`, [DEPARTMENT_ITEM_ID])
        await connection.execute(`DELETE FROM ROOMS r WHERE r.ID=:1`, [ID])
        return responseSuccess(res, {
          msg:"Success",
          status: COMMON.SUCCESS,
        });
      }
      else {
        return responseSuccess(res, {
          msg:"Failed",
          status: COMMON.SUCCESS,
        });
      }
    }
    else if(result?.rows && (TYPE === 'ROOM' ||  TYPE === 'FLOOR')){
      console.log({resultRows: result?.rows })
      if(result?.rows?.length === ROOM.length){
        let IDS = []
        let DEPARTMENT_ITEM_IDS = []
        ROOM.forEach((bed) => {
          IDS.push({ID:bed.ID})
          DEPARTMENT_ITEM_IDS.push({DEPARTMENT_ITEM_ID:bed.DEPARTMENT_ITEM_ID})
        })
        console.log({IDS})
        await connection.executeMany(`DELETE FROM DEPARTMENT_ITEM di WHERE di.ID=:DEPARTMENT_ITEM_ID`, DEPARTMENT_ITEM_IDS)
        await connection.executeMany(`DELETE FROM ROOMS r WHERE r.ID=:ID`, IDS)
        return responseSuccess(res, {
          msg:"Success",
          status: COMMON.SUCCESS,
        });
      }
      else {
        return responseSuccess(res, {
          msg:"Failed",
          status: COMMON.SUCCESS,
        });
      }
    }
    
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  } catch (err) {
    return responseError(res, httpStatus.BAD_REQUEST, messages.generalMessage.Error);
  }
  finally {
    connection.close()
  }
};


