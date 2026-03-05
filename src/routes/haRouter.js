// import express from "express";
import express from 'express';

import { API } from '../constants/api.js';
import {
  createEmployee,
  createEmployeeAccesses,
  createEmployeeAccessesManagement,
  createEmployeeSchedule,
  createInsurance,
  createRole,
  updateRole,
  createRooms,
  createRoomType,
  updateRoomType,
  editEmployee,
  editEmployeeAccesses,
  editEmployeeAccessesManagement,
  editEmployeeSchedule,
  editRooms,
  getEmployeeAccesses,
  getEmployeeDefaultAccesses,
  getEmployees,
  getInsurance,
  getRooms,
  setTimeoutStatus,
  createDepartment,
  getDepartmentsCategories,
  getCategoriesItems,
  updateDepartment,
  createDepartmentCategory,
  updateDepartmentCategory,
  createDepartmentItemType,
  updateDepartmentItemType,
  createDepartmentItem,
  updateDepartmentItem,
  getStaticDataByTypeName,
  getBillableItems,
  deleteBeds,
  setCompany,
  getCompany,
  getCompanyList,
  getInsuranceList,
} from '../controllers/ha.controller.js';

const haRouter = express.Router();
haRouter.post(API.HA.CREATE_ROOM_TYPE, createRoomType);
haRouter.post(API.HA.UPDATE_ROOM_TYPE, updateRoomType);
haRouter.post(API.HA.CREATE_CREATE_EMPLOYEE, createEmployee);
haRouter.post(API.HA.CREATE_EMPLOYEE_ACCESSES, createEmployeeAccesses);
haRouter.post(API.HA.EDIT_EMPLOYEE_ACCESSES, editEmployeeAccesses);
haRouter.post(API.HA.GET_EMPLOYEE_ACCESSES, getEmployeeAccesses);
haRouter.post(API.HA.GET_EMPLOYEE_DEFAULT_ACCESSES, getEmployeeDefaultAccesses);
haRouter.post(API.HA.CREATE_EMPLOYEE_ACCESSES_MANAGEMENT, createEmployeeAccessesManagement);
haRouter.post(API.HA.EDIT_EMPLOYEE_ACCESSES_MANAGEMENT, editEmployeeAccessesManagement);
haRouter.post(API.HA.EDIT_EMPLOYEE, editEmployee);
haRouter.post(API.HA.GET_EMPLOYEES, getEmployees);
haRouter.post(API.HA.CREATE_ROLE, createRole);
haRouter.post(API.HA.UPDATE_ROLE, updateRole);
haRouter.post(API.HA.CREATE_ROOMS, createRooms);
haRouter.post(API.HA.GET_ROOMS, getRooms);
haRouter.post(API.HA.EDIT_ROOMS, editRooms);
haRouter.post(API.HA.CREATE_EMPLOYEE_SCHEDULE, createEmployeeSchedule);
haRouter.post(API.HA.EDIT_EMPLOYEE_SCHEDULE, editEmployeeSchedule);
haRouter.post(API.HA.CREATE_INSURANCE, createInsurance);
haRouter.post(API.HA.GET_INSURANCE, getInsurance);
haRouter.post(API.HA.GET_INSURANCE_LIST, getInsuranceList);
haRouter.post(API.HA.TIMEOUT_STATUS, setTimeoutStatus);
haRouter.post(API.HA.SET_COMPANY, setCompany);
haRouter.post(API.HA.GET_COMPANY, getCompany);
haRouter.post(API.HA.GET_COMPANYLIST, getCompanyList);

haRouter.post(API.HA.CREATE_DEPARTMENT, createDepartment);
haRouter.post(API.HA.GET_DEPARTMENTS_CATEGORIES, getDepartmentsCategories);
haRouter.post(API.HA.GET_DEPARTMENTS_CATEGORIES_ITEMS, getCategoriesItems);
haRouter.post(API.HA.UPDATE_DEPARTMENT, updateDepartment);
haRouter.post(API.HA.CREATE_DEPARTMENT_CATEGORY, createDepartmentCategory);
haRouter.post(API.HA.UPDATE_DEPARTMENT_CATEGORY, updateDepartmentCategory);
haRouter.post(API.HA.CREATE_DEPARTMENT_ITEM_TYPE, createDepartmentItemType);
haRouter.post(API.HA.UPDATE_DEPARTMENT_ITEM_TYPE, updateDepartmentItemType);
haRouter.post(API.HA.CREATE_DEPARTMENT_ITEM, createDepartmentItem);
haRouter.post(API.HA.UPDATE_DEPARTMENT_ITEM, updateDepartmentItem);
haRouter.post(API.HA.GET_STATIC_DATA_BY_TYPE_NAME, getStaticDataByTypeName);
haRouter.post(API.HA.GET_BILLABLE_ITEMS, getBillableItems);
haRouter.post(API.HA.DELETE_BEDS, deleteBeds);
export default haRouter;
