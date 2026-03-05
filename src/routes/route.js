// import express from "express";
import express from 'express'
import { changePassword, login } from '../controllers/auth.controller.js'
import {
  addMedicalHistory,
  createAdmissionData,
  createAllergiesData,
  createAssignment,
  createAuth,
  createBillingItem,
  createDiagnosisData,
  createDiagnosisTreatmentData,
  createEprescriptionData,
  createMedicationData,
  createMedicinesData,
  createNewLabRequest,
  createNextAssignmentData,
  createPatient,
  createPatientAllerigesData,
  createSkeletalButtonData,
  createTransactions,
  createVisit,
  deletion,
  editPatientUpdateVisit,
  updateVisitDetails,
  getAllDoctors,
  getAvailableRooms,
  getCategoryAndTypes,
  getItemsByCategoryName,
  getCommonTable,
  getCommonTableListWithId,
  getDataForNurseCallOut,
  getDepartmentItems,
  getEmployeeById,
  getExaminations,
  getIllnessData,
  getMedicines,
  getPatientInsuranceDiscount,
  getPatientList,
  list,
  listWithId,
  multipleListWithId,
  multipleUpdate,
  searchPatient,
  setMedicalProcedures,
  setPatientInsurance,
  update,
  updateAdmission,
  updateBillingItem,
  updateEprescriptionData,
  updateMedicine,
  updatePatienDetails,
  updatePatient,
  updatePatientTimeOfDeath,
  updatePricing,
  updateTransactions,
  view,
  viewRawId,
  getVacantRooms,
  createNewSession,
  updateSession,
  getLatestSession,
  createTransactionHistoryData,
  getTransactionHistoryData,
  getDepartmentItemsByCategoryName,
  getPharmacyTypes,
  createInventory,
  createIPNOTES,
  getRecordsByVisitId,
  getDepartmentRooms,
  getAssignedRoomBillableItems,
  unAssignRoom,
  getDepartmentsWithRooms,
  getOccupiedRoom,
  getLatestAssignment,
  getHealthCareFacilityPatients,
  updateAdmittedRoom
} from '../controllers/data.controller.js';
import { API } from '../constants/api.js';
import {
  createLaboratoryAttachment,
  createLaboratoryStatus,
  createNewVisitLog,
  createPaymentsData,
  createPricingData,
  setEmployeeNotificationStatus,
  getAdmissionVisitLogs,
  getCompletedLaboratories,
  getForPayments,
  getBillableItemsByVisitId,
  getBillableItemsByCategory,
  getBillableItemsByDepartment,
  getLaboratories,
  getPatientCurrentData,
  getPatientsForAdmission,
  getAdmittedPatients,
  markAsPaidAllPayments,
  markPaymentAsPaid,
  checkEmployeeNotificationStatus,
  checkDoctorsNotificationStatus,
  refreshToken,
  mortuaryPatientList,
  getMortuaryLogs,
  setMortuaryLogs,
  forgotPassword,
  pharmacyPrescriptionList,
  getWalkInPharmacyList,
  setWalkInPharmacyList,
  updateServeEprescription,
  setAppointment,
  scheduleFollowUp,
  getAppointments,
  getAllOtherPatientData,
  getPatientQueueAppointment,
  setRevisit,
  getVisitAndAppointment,
  getServedRequest,
  getLabAttachments,
} from '../controllers/employee.controler.js'
import { getReportFilterData, reporting } from '../controllers/reporting.controller.js'

const router = express.Router()
// Auth routes
router.post(API.AUTH.LOGIN, login);
router.post(API.AUTH.CHANGE_PASSWORD, changePassword);

router.post(API.MAIN.GET_PATIENT_CURRENT_DATA, getPatientCurrentData);

router.post(API.MAIN.GET_ILLNESS_DATA, getIllnessData); // update 1 doc

router.post(API.MAIN.CREATE_USER_AUTH, createAuth);

router.post(API.MAIN.CREATE_PATIENT, createPatient);
router.post(API.MAIN.GET_EMPLOYEE, getEmployeeById);
router.post(API.MAIN.GET_ALL_OTHER_PATIENT_DATA, getAllOtherPatientData);
router.post(API.MAIN.UPDATE_PATIENT, updatePatient);

router.post(API.MAIN.CREATE_VISIT, createVisit);
router.post(API.MAIN.UPDATE_VISIT, editPatientUpdateVisit);
router.post(API.MAIN.UPDATE_VISIT_DETAILS, updateVisitDetails);
router.post(API.MAIN.SEARCH_PATIENT, searchPatient);

router.post(API.MAIN.SET_INSURANCE_PATIENT, setPatientInsurance);

router.post(API.MAIN.CREATE_ASSIGNMENT, createAssignment);
router.post(API.MAIN.CREATE_ADMISSION, createAdmissionData);
router.post(API.MAIN.CREATE_NEXT_ASSIGNMENT, createNextAssignmentData);
router.post(API.MAIN.CREATE_LABORATORY_REQUEST, createNewLabRequest);
router.post(API.MAIN.SET_MEDICAL_PROCEDURES, setMedicalProcedures);
router.post(API.MAIN.CREATE_SKELETAL_BUTTONS, createSkeletalButtonData);
router.post(API.MAIN.CREATE_ALLERGIES_DATA, createAllergiesData);
router.post(API.MAIN.CREATE_MEDICATIONS_DATA, createMedicationData);
router.post(API.MAIN.CREATE_PATIENT_ALLERGIES_DATA, createPatientAllerigesData);
router.post(API.MAIN.CREATE_DIAGNOSIS, createDiagnosisData);
router.post(API.MAIN.CREATE_DIAGNOSIS_TREATMENTS, createDiagnosisTreatmentData);
router.post(API.MAIN.ADD_MEDICAL_HISTORY, addMedicalHistory);
router.post(API.MAIN.CREATE_EPRESCRIPTION, createEprescriptionData);
router.post(API.MAIN.UPDATE_EPRESCRIPTION, updateEprescriptionData);

router.post(API.MAIN.CREATE_PAYMENTS_DATA, createPaymentsData);
router.post(API.MAIN.MARK_PAYMENT_AS_PAID, markPaymentAsPaid);
router.post(API.MAIN.UPDATE_ALL_PAYMENTS, markAsPaidAllPayments);

router.post(API.MAIN.CREATE_MEDICINES_DATA, createMedicinesData);
router.post(API.MAIN.UPDATE_MEDICINE_DATA, updateMedicine);

router.post(API.MAIN.CREATE_PRICING_DATA, createPricingData);
router.post(API.MAIN.UPDATE_PRICING_DATA, updatePricing);

router.post(API.MAIN.CREATE_VISIT_LOGS_DATA, createNewVisitLog);
router.post(API.MAIN.GET_ADMISSION_VISIT_LOGS, getAdmissionVisitLogs);

router.post(API.MAIN.GET_PATIENT_FOR_ADMISSION, getPatientsForAdmission);
router.post(API.MAIN.GET_ADMITTED_PATIENTS, getAdmittedPatients);
router.post(API.MAIN.UPDATE_ADMISSION_DATA, updateAdmission);

router.post(API.MAIN.UPDATE_PATIENTS_DETAILS, updatePatienDetails);
router.post(API.MAIN.GET_FOR_NURSE_CALLOUT, getDataForNurseCallOut);
router.post(API.MAIN.GET_FOR_PAYMENTS, getForPayments);
router.post(API.MAIN.GET_BILLABLE_ITEMS_BY_VISIT_ID, getBillableItemsByVisitId);
router.post(API.MAIN.GET_CATEGORY_BILLABLE_ITEMS, getBillableItemsByCategory);
router.post(API.MAIN.GET_DEPARTMENT_BILLABLE_ITEMS, getBillableItemsByDepartment);
router.post(API.MAIN.GET_COMPLETED_LABORATORIES, getCompletedLaboratories);

router.post(API.MAIN.LIST_WITH_ID, listWithId); // list of table with id
router.post(API.MAIN.GET_COMMON_TABLE, getCommonTable); // list of table name,id,search
router.post(API.MAIN.GET_COMMON_TABLE_LIST_WITH_ID, getCommonTableListWithId); // list of table name,id,search
router.post(API.MAIN.MULTIPLE_LIST, multipleListWithId); // get  multiple table
router.post(API.MAIN.UPDATE_MULTIPLE_TABLE, multipleUpdate); // update multiple table

router.post(API.MAIN.GET_LABORATORIES, getLaboratories); // get laboratories
router.post(API.MAIN.GET_LAB_ATTACHMENTS, getLabAttachments); // get lab attachments
router.post(API.MAIN.CREATE_LABORATORY_STATUS, createLaboratoryStatus); // create laboratory status
router.post(API.MAIN.CREATE_LABORATORY_ATTACHMENT, createLaboratoryAttachment); // create laboratory attachment

router.post(API.MAIN.REPORTING, reporting);

router.post(API.MAIN.SET_EMPLOYEE_NOTIFICATION, setEmployeeNotificationStatus); // create employee notificationStatus
router.post(API.MAIN.GET_EMPLOYEE_NOTIFICATION, checkEmployeeNotificationStatus); // get employee notificationStatus
router.post(API.MAIN.GET_DOCTORS_NOTIFICATION, checkDoctorsNotificationStatus); // get doctors notificationStatus

router.post(API.MAIN.GET_CATEGORY_EXAMS, getExaminations);
router.get(API.MAIN.GET_DEPARTMENT_ITEMS, getDepartmentItems);
router.post(API.MAIN.GET_CATEGORY_TYPES, getCategoryAndTypes);
router.post(API.MAIN.GET_ITEMS_BY_CATEGORY_NAME, getItemsByCategoryName);
router.get(API.MAIN.GET_MEDICINE, getMedicines);
router.get(API.MAIN.GET_AVAILABLE_ROOMS, getAvailableRooms);
router.get(API.MAIN.GET_VACANT_ROOMS, getVacantRooms);
router.get(API.MAIN.GET_PATIENT_INSURANCE_DISCOUNT, getPatientInsuranceDiscount);

router.post(API.MAIN.CREATE_BILLING_ITEM, createBillingItem);
router.post(API.MAIN.UPDATE_BILLING_ITEM, updateBillingItem);
router.post(API.MAIN.CREATE_TRANSACTION, createTransactions);
router.post(API.MAIN.UPDATE_TRANSACTION, updateTransactions);

router.post(API.MAIN.MORTUARY_PATIENT_LIST, mortuaryPatientList); // get all patients in mortuary
router.post(API.MAIN.GET_MORTUARY_LOGS, getMortuaryLogs); // get mortuary logs
router.post(API.MAIN.SET_MORTUARY_LOGS, setMortuaryLogs); // set mortuary logs

router.post(API.MAIN.GET_PHARMACY_PRESCRIPTION_LIST, pharmacyPrescriptionList); // get pharmacy prescription list
router.post(API.MAIN.GET_WALK_IN_PHARMACY_LIST, getWalkInPharmacyList); // get walk-in pharmacy prescription list
router.post(API.MAIN.SET_WALK_IN_PHARMACY_LIST, setWalkInPharmacyList); // set walk-in pharmacy prescription list
router.post(API.MAIN.UPDATE_SERVE_PHARMACY, updateServeEprescription); // update is_dispense pharmacy
router.post(API.MAIN.GET_SERVED_PHARMACY, getServedRequest); // get all served request in pharmacy and walkin

router.post(API.AUTH.FORGOT_PASSWORD, forgotPassword);

// Generic CRUD routes
router.get(API.MAIN.VIEW, view); // view one doc
router.get(API.MAIN.VIEW_RAW_ID, viewRawId); // view rawId  doc
router.get(API.MAIN.LIST, list); // view all docs
router.get(API.MAIN.DELETE, deletion); // delete 1 doc
router.post(API.MAIN.UPDATE, update); // update 1 doc

router.post(API.MAIN.REFRESH_TOKEN, refreshToken); // get doctors notificationStatus

router.post(API.MAIN.GET_PATIENT_LIST, getPatientList); // get all patients including visit and assignment

router.post(API.MAIN.UPDATE_PATIENT_TIME_OF_DEATH, updatePatientTimeOfDeath);
router.post(API.MAIN.SET_APPOINTMENT, setAppointment);
router.post(API.MAIN.SET_REVISIT, setRevisit);
router.post(API.MAIN.GET_VISIT_APPOINTMENT, getVisitAndAppointment);
router.post(API.MAIN.SCHEDULE_FOLLOW_UP, scheduleFollowUp);
router.post(API.MAIN.GET_ALL_DOCTORS, getAllDoctors);
router.post(API.MAIN.GET_APPOINTMENTS, getAppointments); // Get appointments
router.post(API.MAIN.GET_PATIENT_QUEUE_APPOINTMENTS, getPatientQueueAppointment); // Get appointments

router.post(API.MAIN.CREATE_NEW_SESSION, createNewSession);
router.post(API.MAIN.UPDATE_SESSION, updateSession);
router.post(API.MAIN.GET_LATEST_SESSION, getLatestSession);
router.post(API.MAIN.CREATE_TRANSACTION_HISTORY_DATA, createTransactionHistoryData);
router.post(API.MAIN.GET_TRANSACTION_HISTORY_DATA, getTransactionHistoryData);
router.post(API.MAIN.GET_PHARMACY_TYPES, getPharmacyTypes);
router.post(API.MAIN.CREATE_INVENTORY, createInventory);
router.post(API.MAIN.CREATE_IP_NOTES, createIPNOTES);
router.post(API.MAIN.GET_RECORDS_BY_VISIT_ID, getRecordsByVisitId);
router.post(API.MAIN.GET_DEPARTMENT_ROOMS, getDepartmentRooms);
router.post(API.MAIN.GET_ASSIGNED_ROOMS_BILLABLE_ITEMS, getAssignedRoomBillableItems);
router.post(API.MAIN.UN_ASSIGN_ROOM, unAssignRoom);
router.post(API.MAIN.GET_DEPARTMENTS_WITH_ROOMS, getDepartmentsWithRooms);
router.post(API.MAIN.GET_OCCUPIED_ROOM, getOccupiedRoom);
router.post(API.MAIN.GET_LATEST_ASSIGNMENT, getLatestAssignment);
router.post(API.MAIN.GET_FACILITY_PATIENTS, getHealthCareFacilityPatients);
router.post(API.MAIN.UPDATE_ADMITTED_ROOM, updateAdmittedRoom);
router.post(API.MAIN.GET_DEPARTMENT_ITEM, getDepartmentItemsByCategoryName);

router.post(API.MAIN.GET_REPORT_FILTER_DATA, getReportFilterData);

export default router;
