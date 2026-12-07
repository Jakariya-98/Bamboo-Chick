import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  reference:{type:String,unique:true}, guestHash:{type:String,select:false,index:true},
  customer:{name:String,phone:String,email:String,house:String,floor:String,road:String,block:String,station:String,postOffice:String,district:String,address:String},
  product:{type:mongoose.Schema.Types.ObjectId,ref:'Product'}, designCode:String, productName:String,
  sizeMode:String, pieces:[{width:Number,length:Number,qty:Number,finish:String,border:String,background:String,rolling:String,custom:String,_id:false}],
  delivery:String,notes:String, estimate:Number, estimateHigh:Number,
  quoteAccessHash:{type:String,select:false},
  actualCost: {type:Number, min:0},
  status:{type:String,default:'New Enquiry'}, quote:{number:String,issued:Date,expires:Date,goods:Number,delivery:Number,installation:Number,customisation:Number,total:Number,terms:String},
  decisionNote:String, cancelReason:String, cancelledBy:String,
  buyerNotices:[{key:String,title:String,message:String,createdAt:Date,readAt:Date,_id:false}],
  history:[{status:String,at:Date,note:String,_id:false}]
},{timestamps:true, optimisticConcurrency:true});
export default mongoose.model('Enquiry',schema);
