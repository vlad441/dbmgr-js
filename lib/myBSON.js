// ============== myBSON v0.0.2 ==============
let myBSON={};

myBSON.serialize=function(doc, ex=false){ const intsz=ex?8:4; let insertCStr = this.insertCStr; let buffs=[];
  for(let key in doc){ if(doc.hasOwnProperty(key)){ const value = doc[key]; let bf;
	if(typeof(value)==="number"){ if(Number.isInteger(value)&&value<=2147483647){ bf=Buffer.alloc(key.length+6); bf[0]=0x10; bf.writeInt32LE(value, key.length+2); } // Int32
		else{ bf=Buffer.alloc(key.length+10); bf[0]=0x01; bf.writeDoubleLE(value, key.length+2); } insertCStr(bf, key, 1); // Double
	}else if(typeof(value) === "string"){ let vlen=Buffer.byteLength(value, 'utf8'); bf=Buffer.alloc(key.length+7+vlen); bf[0]=0x02; insertCStr(bf, key, 1); 
		this.insertSz(bf, vlen+1, key.length+2); insertCStr(bf, value, key.length+6); } // String
	else if(value===null){ bf=Buffer.alloc(key.length+2); bf[0]=0x0A; insertCStr(bf, key, 1); } // Null
	else if(typeof(value)==="object"){
		if(Array.isArray(value)){ bf=Buffer.alloc(key.length+2); bf[0]=0x04; insertCStr(bf, key, 1); let bsonarr={};
		  for(let i=0;i<value.length;i++){ bsonarr[i.toString()] = value[i]; } bf=Buffer.concat([bf, this.serialize(bsonarr, ex)]); // Array
		}else if(Buffer.isBuffer(value)){ bf=Buffer.alloc(key.length+3+intsz); bf[0]=0x05; insertCStr(bf, key, 1); // Binary data
			this.insertSz(bf, value.length, key.length+2, intsz); bf[bf.length-1]=0; bf=Buffer.concat([bf, value]); }
		else{ bf=Buffer.alloc(key.length+2); bf[0]=0x03; insertCStr(bf, key, 1); bf=Buffer.concat([bf, this.serialize(value, ex)]); } // Object (Embedded document)
	}else if(typeof(value) === "boolean"){ bf=Buffer.alloc(key.length+3); bf[0]=0x08; insertCStr(bf, key, 1); bf[bf.length-1]=value?0x01:0x00; } // Boolean
	else if(typeof(value)==="bigint"){ bf=Buffer.alloc(key.length+10); bf[0]=0x12; this.writeInt64LE(value, key.length+2); } // Int64
	else if(typeof(value)==="undefined"){ bf=Buffer.alloc(key.length+2); bf[0]=0x06; insertCStr(bf, key, 1); } // Undefined
	else{ throw new Error(`Unsupported BSON type for key ${key}`); } buffs.push(bf); } }
  let buff = Buffer.concat(buffs); buff=Buffer.concat([Buffer.alloc(intsz), buff, Buffer.from([0])]); // Concat+Null terminator
  this.insertSz(buff, buff.length, 0, intsz); return buff; }

myBSON.parse=function(bson, ex=false, offset=0){ const intsz=ex?8:4; let readSz = this.readSz; if(bson.length<5){ throw new Error("BSON.parse: This document is too small (<5 bytes)"); }
	const len = readSz(bson, offset, intsz); if(offset==0&&len!==bson.length){ throw new Error("BSON.parse: Incorrect document: Invalid length - "+len+"/"+bson.length); }
	const doc = {}; const end = offset+len; offset+=intsz; if(end > bson.length){ throw new Error("BSON.parse: Buffer out of bounds."); }
	while(offset < end){ if(bson[offset]===0){ break; } let type = bson[offset++];
		let [key, offset1] = this.readCString(bson, offset); offset=offset1;
		switch(type){
			case 0x01: doc[key] = bson.readDoubleLE(offset); offset+=8; break; // double
			case 0x02:  // string
				let length = bson.readInt32LE(offset); offset+=4; doc[key] = bson.toString("utf-8", offset, offset+length-1); offset+=length; break;
			case 0x03: doc[key] = this.parse(bson, ex, offset); offset+=readSz(bson, offset, intsz); break; // embedded document
			case 0x04: doc[key] = Object.values(this.parse(bson, ex, offset)); offset+=readSz(bson, offset, intsz); break; // Array
			case 0x05: { let tlen = readSz(bson, offset, intsz); offset+=intsz; let subtype = bson[offset++]; // Binary data
				doc[key] = bson.slice(offset, offset+tlen); offset+=tlen; break; }
			case 0x06: doc[key] = undefined; break; // Undefined
			case 0x07: { // ObjectID
				doc[key] = bson.slice(offset, offset+12).toString('hex'); offset+=12; break; }
			case 0x08: { // Boolean
				if(bson[offset]===0){ doc[key] = false; }else{ doc[key] = true; } offset+=1; break;  }
			case 0x10: doc[key] = bson.readInt32LE(offset); offset+=4; break; // int32
			case 0x09: // DateTime (Unix Timestamp)
			case 0x12: doc[key] = this.readInt64LE(bson, offset); offset+=8; break; // int64
			case 0x11: // Timestamp (MongoDB 2x32bit numbers Timestamp)
				doc[key] = { t: bson.readUInt32LE(offset+4), i: bson.readUInt32LE(offset) }; offset+=8; break;
			case 0x0A: doc[key] = null; break; // Null value
			default:
				console.log(doc); throw new Error(`Unknown or unsupported BSON type: 0x${type.toString(16)}`);
		} } if(bson[offset++] !== 0x00){ throw new Error("Expected null terminator at end of document"); } return doc; }

myBSON.readSz=function(buff, offset, sz=4){ if(sz==4){ return buff.readUInt32LE(offset); }else{ return this.readInt64LE(buff, offset); } }
myBSON.insertSz=function(buff, value, offset=0, sz=4){ if(sz==4){ buff.writeUInt32LE(value, offset); }else{ this.writeInt64LE(buff, value, offset); } }

myBSON.readCString=function(buff, offset=0){ let start = offset; while(buff[offset]!==0){ offset++; }
	return [buff.toString('utf-8', start, offset++), offset]; }
myBSON.insertCStr=function(buff, str, offset=0){ let vlen=Buffer.byteLength(str, 'utf8'); buff.write(str, offset, "utf8"); buff[offset+vlen] = 0x00; }

myBSON.readInt64LE=function(buff, offset=0){ const lower = buff.readUInt32LE(offset);
  const upper = buff.readInt32LE(offset + 4); return lower + 0x100000000 * upper; }

myBSON.writeInt64LE=function(buff, value, offset=0){ const lower = value & 0xFFFFFFFF; const upper = Math.floor(value / 0x100000000);
  buff.writeUInt32LE(lower, offset); buff.writeInt32LE(upper, offset + 4); return buff; }

module.exports=myBSON;
