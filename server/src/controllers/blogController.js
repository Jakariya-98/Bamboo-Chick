import { notify } from '../utils/notifications.js';
import Blog from '../models/Blog.js';
import mongoose from 'mongoose';
import { ApiError, asyncHandler } from '../utils/http.js';
import { validImageUrl, TONE_KEYS } from '../../../shared/rules.mjs';
import { uploadDir } from '../middleware/upload.js';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { VIDEO_LIMIT } from '../../../shared/rules.mjs';
const query = q => q.populate('author','name').populate('product','name');
const find = async id => { if(!mongoose.isValidObjectId(id))throw new ApiError(404,'Blog not found'); const b=await Blog.findById(id); if(!b)throw new ApiError(404,'Blog not found'); return b; };
async function fields(raw, prior={}){
  const title=raw.title ?? prior.title, body=raw.body ?? prior.body, tone=raw.tone ?? prior.tone ?? 'natural';
  const coverImage=raw.coverImage ?? prior.coverImage ?? '', video=raw.video ?? prior.video ?? '';
  const product=raw.product === undefined ? prior.product : raw.product || null;
  if(typeof title!=='string'||!title.trim()||title.length>200||typeof body!=='string'||!body.trim()||body.length>100000)throw new ApiError(400,'Title and content are required (200 and 100,000 characters max)');
  if(!TONE_KEYS.includes(tone)||!validImageUrl(coverImage)||(product && !mongoose.isValidObjectId(product)))throw new ApiError(400,'Invalid blog fields');
  if(video){if(typeof video!=='string'||!/^\/uploads\/[a-zA-Z0-9.-]+\.(mp4|webm|mov)$/.test(video))throw new ApiError(400,'Upload a supported video first'); const file=await stat(path.join(uploadDir,path.basename(video))).catch(()=>null);if(!file?.isFile()||file.size>VIDEO_LIMIT||file.size===0)throw new ApiError(400,'Video not found or exceeds 100 MB');}
  return {title:title.trim(),body,tone,coverImage,video,product:product||null};
}
export const listBlogs=asyncHandler(async(_req,res)=>res.json(await query(Blog.find().sort({createdAt:-1}))));
export const getBlog=asyncHandler(async(req,res)=>{const b=await find(req.params.id);res.json(await b.populate(['author','product'].map(path=>({path,select:'name'}))));});
export const createBlog=asyncHandler(async(req,res)=>{const b=await Blog.create({...await fields(req.body),author:req.user._id});if(req.user.role==='admin')await notify({role:'seller',eventKey:`blog:${b._id}`,title:'New blog published',message:`Admin published ${b.title}.`,link:'/blog'});res.status(201).json(b);});
export const updateBlog=asyncHandler(async(req,res)=>{const b=await find(req.params.id);b.set(await fields(req.body,b));await b.save();res.json(b);});
export const deleteBlog=asyncHandler(async(req,res)=>{const b=await find(req.params.id);await b.deleteOne();res.json({message:'Blog deleted'});});
