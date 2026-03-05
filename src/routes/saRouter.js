// import express from "express";
import express from 'express';
import {
  createFacilityGroup,
  createHealthCareFacility,
  createHospitalAdmin,
  editHealthCareFacility,
  editHospitalAdmin,
  getHospitalFacilityIndividual,
  getHospitalFacilityStaticData,
  getSaTable,
  moveHealthCareFacility,
  addHospitalFacilityStaticData,
  deleteFacilityData,
  editHospitalFacilityStaticData
} from '../controllers/sa.controller.js';
import { API } from '../constants/api.js';

const saRouter = express.Router();
saRouter.post(API.SA.CREATE_FACILITY_GROUP, createFacilityGroup);
saRouter.post(API.SA.GET_SA_TABLE_DATA, getSaTable);
saRouter.post(API.SA.CREATE_FACILITY_HOSPITAL, createHealthCareFacility);
saRouter.post(API.SA.CREATE_HOSPITAL_ADMIN, createHospitalAdmin);
saRouter.post(API.SA.EDIT_FACILITY_HOSPITAL, editHealthCareFacility);
saRouter.post(API.SA.MOVE_FACILITY_HOSPITAL, moveHealthCareFacility);
saRouter.post(API.SA.EDIT_FACILITY_HOSPITAL_ADMINS, editHospitalAdmin);
saRouter.post(API.SA.GET_HOSPITAL_FACILITY, getHospitalFacilityIndividual);
saRouter.post(API.SA.GET_HOSPITAL_FACILITY_STATIC_DATA, getHospitalFacilityStaticData);
saRouter.post(API.SA.ADD_HOSPITAL_FACILITY_STATIC_DATA, addHospitalFacilityStaticData);
saRouter.post(API.SA.DELETE_HOSPITAL_FACILITY_DATA, deleteFacilityData);
saRouter.post(API.SA.EDIT_HOSPITAL_FACILITY_STATIC_DATA, editHospitalFacilityStaticData);

export default saRouter;
