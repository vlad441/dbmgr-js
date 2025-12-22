// Unofficial minimal MongoDB driver special for dbmgr
const net = require('net'); const tls=require('tls'); const crypto = require('crypto');
const myBSON = require("../lib/myBSON.js"); const ADMDB="admin"; //const OPMSG_SUPPORT=6;
const OPMSG_SUPPORT=999; //999 ONLY THE TEST

let engine = { wire:{},
	connect(){ this._init(); let connection=this.connection; let mgr=this; return new Promise(function(resolve, reject){
		if(this.socket&&!this.socket.destroyed){ return false; } let eventname="connect"; mgr.tlsmode="InSecure";
		if(connection.tls){ mgr.socket = new tls.connect({port: connection.port, host: connection.host,
				timeout: 5000, rejectUnauthorized:(!connection.tlsAllowInvalidCertificates) }); eventname="secureConnect"; mgr.tlsmode="TLS";
		}else{ mgr.socket = net.createConnection({port: connection.port, host: connection.host}); }
		mgr.socket.once(eventname, async function(){ mgr.socket.data={}; console.log("Успешное "+eventname+" подключение");
		  try{ console.log(mgr.socket.getCipher()); }catch(err){} mgr.socket.on("data", (data)=>SockBSONSplit(mgr.socket, data));
		  let resp = await mgr._MongoAuth(); mgr.socket._wireprotocol=mgr.wire; resolve(resp);
		});
		mgr.socket.on('error', (error) => { this.connected=false; mgr.socket.destroy(); reject(error); });
		mgr.socket.on('close', () => { this.connected=false; });
	});},
	async close(){ this.socket.destroy(); return true; },
	// ====== mongodb wire: Collections ======
	async listDatabases(){ let WireReq=this.WireReq.bind(this); // Resp: [ 'admin', 'local', 'db1', ... , "dbN" ];
		let resp = await WireReq({listDatabases: 1, nameOnly: true, $db: ADMDB}, {});
		let resp1=[]; for(let key in resp.body[0].databases){ resp1.push(resp.body[0].databases[key].name); } return resp1;	},

	async listCollections(){ let WireReq=this.WireReq.bind(this); // Resp: [ 'collect1', 'table2', 'collect3', ... , "collectionN" ];
		let resp = await WireReq({listCollections: 1, nameOnly: true, $db: this.connection.dbname}, {});
		let resp1=[]; for(let key in resp.body[0].cursor.firstBatch){ resp1.push(resp.body[0].cursor.firstBatch[key].name); } return resp1;	},

	async createCollection(collectionName, options={}){ let resp = await this.WireReq({create: collectionName, $db: this.connection.dbname}, {}); if(resp.body[0].ok){ return true; }else{ return false; } },
	async dropCollection(collectionName, options={}){ let resp = await this.WireReq({drop: collectionName, $db: this.connection.dbname}, {}); if(resp.body[0].ok){ return true; }else{ return false; } },
	// ====== mongodb wire: CRUD ======

	// === TODO: Отправлять флаг "Exhaust" для приема всех данных за один запрос.
	// === TODO: Выдавать исключения при отсутствии коллекции, сейчас это не проверяется: выдает пустой массив, буд-то бы коллекция есть
	// === TODO: Затестить запись и поиск по ObjectID
	// === TODO: Несколько IP адресов MongoDB, пул подключений из сокетов.
	async find(collectionName, filter={}, options={}){ if(options.fields){ options.projection=options.fields; delete options.fields; } let dbname = this.connection.dbname;
		options=Object.assign({find: collectionName, filter}, options, {$db: dbname});
		let resp = await this.WireReq(options, {});
		if(resp.body[0]&&resp.body[0].cursor){ return resp.body[0].cursor.firstBatch; }else{ return resp.body; }
	},
	async findOne(collectionName, filter={}, options={}){ options.limit=1;
		let resp = await this.find(collectionName, filter, options); if(resp.length>=1){ return resp[0]; }else{ return null; } },

	insert(collectionName, document, options={}){ return this._insertDocuments(collectionName, [document], options); },
	insertMany(collectionName, documents, options={}){ return this._insertDocuments(collectionName, documents, options); },
	insertOne(collectionName, document, options={}){ return this._insertDocuments(collectionName, [document], options); },
	async _insertDocuments(collectionName, documents, options={}, trys=0){ let insertedIds=[];
		if(this.collections[collectionName]&&this.collections[collectionName].opts.autoincrement){
			for(let doc of documents){ if(!("_id" in doc)||trys>=1){ doc._id=this._assignID(collectionName); insertedIds.push(doc._id); } } }

		let resp1 = await this.WireReq({insert: collectionName, documents, $db: this.connection.dbname});
		if(resp1.body[0].writeErrors){
			if(this.collections[collectionName]&&this.collections[collectionName].opts.autoincrement&&trys<1){
				await this._CalcNextID(collectionName); return this._insertDocuments(collectionName, documents, {}, ++trys); }
			return {insertedCount: 0, insertedIds:[], ok:false, reason:"("+resp1.body[0].writeErrors[0].errmsg+")"};
		} return {insertedCount: resp1.body[0].n, insertedIds, ok:true};
  },

	update(collectionName, filter, update, options={}){ options.multi=false; return this.updateOne(collectionName, filter, update, options); },
	updateMany(collectionName, filter, update, options={}){ options.multi=true; return this._updateDocuments(collectionName, filter, update, options); },
	updateOne(collectionName, filter, update, options={}){ options.multi=false; return this._updateDocuments(collectionName, filter, update, options); },
	async _updateDocuments(collectionName, filter, update, options={}){ if(!options.upsert){ options.upsert=false; }
		let resp = await this.WireReq({update: collectionName, updates:
			[{q:filter, u:update, upsert:options.upsert, multi:options.multi}], $db: this.connection.dbname});
		let ret = { matchedCount:resp.body[0].n, modifiedCount:resp.body[0].nModified }
		if(resp.upserted){ ret.upsertedCount=resp.upserted.length; resp.upsertedId=resp.upserted[0]._id; } return ret;
	},

	replace(collectionName, filter={}, replacement={}, options={}){ options.multi=false; return this._updateDocuments(collectionName, filter, replacement, options); },
	replaceOne(collectionName, filter={}, replacement={}, options={}){ options.multi=false; return this._updateDocuments(collectionName, filter, replacement, options); },

	deleteOne(collectionName, filter={}){ return this._deleteDocuments(collectionName, filter, limit=1); },
    deleteMany(collectionName, filter={}){ return this._deleteDocuments(collectionName, filter); },
    async _deleteDocuments(collectionName, filter={}, limit=0){
		let resp = await this.WireReq({delete: collectionName, deletes: [{q:filter, limit}], $db: this.connection.dbname});
		if(resp.body[0].n){ return { deletedCount:resp.body[0].n, ok:true } }else{ return { deletedCount:0, ok:false } }
    },
	countDocuments(collectionName, filter={}){ return this.elemsCount(collectionName, filter); },
	async stats(collectionName){ let db = this.db; let resp; if(collectionName===undefined||collectionName===null||collectionName==="")
			{ resp = await this.WireReq({dbStats: 1, $db: this.connection.dbname}); }
		else{ resp = await this.WireReq({collStats: collectionName, $db: this.connection.dbname}); }
		return ParseSimpleValues(resp.body[0]);	},
    // ====== other functions =====
	count: (collectionName, filter) => this.elemsCount(collectionName, filter),
	async elemsCount(collectionName, filter={}){
		let resp = await this.WireReq({aggregate: collectionName, pipeline: [ { $match: filter },
			{ $group: { _id: null, count: {$sum: 1}}} ], cursor : { }, $db: this.connection.dbname});
		if(resp.body[0].cursor.firstBatch[0]){ return resp.body[0].cursor.firstBatch[0].count; }else{ return 0; } },
	users:{
		async list(opts={}){ if(!opts.db){opts.db=ADMDB} let resp = await this.WireReq({usersInfo: 1, $db: opts.db});
			if(opts.detail){ return resp.body[0].users; }else{ return resp.body[0].users.map(u=>u.user); } },
		async get(user="", opts={}){ if(!opts.db){opts.db=ADMDB}
			let resp = await this.WireReq({usersInfo: {user, db: opts.db}}); return resp.body[0].users[0]||null; },
		async create(user, pwd="", opts={}){ let command={createUser: user, pwd}; let roles=[];
			if(opts.roles){ for(let rname in opts.roles){ roles.push({ role:rname }); } } command.roles=roles;
			if(opts.db){ command["$db"]=opts.db; } let resp = await this.WireReq(command); return resp.body[0]; },
		async drop(user="", opts={}){ if(!opts.db){opts.db=ADMDB} let resp = await this.WireReq({dropUser: user, $db: opts.db});
			if(resp.body[0].ok){ return true; }else{ return Promise.reject(resp.body[0].errmsg); } },
		async setPassword(user="", newpass="", opts={}){ if(!opts.db){opts.db=ADMDB}
			let resp = await this.WireReq({updateUser: user, pwd:newpass, $db: opts.db});
			if(resp.body[0].ok){ return true; }else{ return Promise.reject(resp.body[0].errmsg); } },
		async setRoles(user="", nroles=[], opts={}){ let roles=await this.WireReq({usersInfo: {user, db: opts.db}});
		  for(let rname in nroles){ roles.push({ role:rname }); } command.roles=roles;
			let resp = await this.WireReq({updateUser: user, roles:[]}); return resp.body[0]; },
		async grantRoles(user="", roles=[]){ return []; },
		async revokeRoles(user="", roles=[]){ return []; },
		async getRolesList(){ return ["root"]; },
	},
	// ================= =================
	_init(){ this.users.WireReq=WireReq.bind(this); },
	_MongoAuth, _MongoURIParse, WireReq,
};

function ParseSimpleValues(resp1){ let resp={}; for(let key in resp1){
	if(typeof(resp1[key])==="string"||typeof(resp1[key])==="number"){ resp[key]=resp1[key]; } } if(!("ok" in resp)){resp.ok=true;} return resp; }

// ====================== Низкоуровневая реализация Wire Protocol ======================

let cache={ requestId: 0, requests:{} };
		 
function SockBSONSplit(socket, buff){ socket.data.buff=Buffer.concat([socket.data.buff, buff]);
    while(true){ if(socket.data.buff.length < 4){ break; } let bSize = BSON.readSz(socket.data.buff, 0);
        if(socket.data.buff.length < bSize){ break; } OnWireMsg(socket, WireParse(socket.data.buff.slice(0, bSize)));
        socket.data.buff = socket.data.buff.slice(bSize); } }

function OnWireMsg(socket, wiremsg){ console.log("OnWireMsg:", wiremsg);
	let requestId = wiremsg.header.responseTo;
    if(cache.requests[requestId]){ cache.requests[requestId].resolve(wiremsg);
        delete cache.requests[requestId]; } }

async function _MongoAuth(method){ let connection=this.connection; let WireReq = this.WireReq.bind(this);
	let resp = await WireReq({ismaster:1}, {opCode:"OP_QUERY"}); this.wire=resp.body[0];

	function ScramParse(scramstr){ scramstr = scramstr.split(','); let result = {};
		for (let i = 0; i < scramstr.length; i++){ scramstr[i] = scramstr[i].split('=');
			result[scramstr[i][0]] = scramstr[i].slice(1).join("="); } return result; }
	if(method===undefined&&connection.login===""){ method = "None"; }
	if(method===undefined){ method = (this.wire.maxWireVersion>=OPMSG_SUPPORT) ? "SCRAM-SHA-256" : "SCRAM-SHA-1"; }
	let opCode = (this.wire.maxWireVersion>=OPMSG_SUPPORT) ? "OP_MSG" : "OP_QUERY"; this.wire.Q_OPCODE=opCode;

	if(method==="SCRAM-SHA-256"||method==="SCRAM-SHA-1"){ let hashAlgorithm = (method==="SCRAM-SHA-256") ? "sha256" : "sha1";
		let saltLength = (method === "SCRAM-SHA-256") ? 32 : 20;

		let cnonce = crypto.randomBytes(16).toString('base64'); let clientFirstMsg="n="+connection.login+",r="+cnonce;
		let body = {saslStart: 1, mechanism: method, payload: Buffer.from("n,,"+clientFirstMsg), $db: connection.authdb, options: { skipEmptyExchange: true }};
		resp = await WireReq(body, {opCode}); resp=resp.body[0];
		if(!resp.ok){ return Promise.reject("[dbmgr] MongoAuth: "+resp.codeName+": "+resp.errmsg+" (step0)"); this.socket.destroy(); }
		let conversationId=resp.conversationId; let serverFirstMsg=resp.payload.toString(); resp=ScramParse(serverFirstMsg); let preparedpass = connection.pass;
		if(method==="SCRAM-SHA-1"){ preparedpass = crypto.createHash('md5').update(connection.login+':mongo:'+connection.pass).digest('hex'); }

		let saltedPass = crypto.pbkdf2Sync(preparedpass, Buffer.from(resp.s, "base64"), Number(resp.i), saltLength, hashAlgorithm);
		let clientKey = crypto.createHmac(hashAlgorithm, saltedPass).update("Client Key").digest();
		let storedKey = crypto.createHash(hashAlgorithm).update(clientKey).digest();
		console.log("hashAlgorithm:", hashAlgorithm, "saltedPass: ", saltedPass);

		let FinalMessage = "c=biws,r="+resp.r; let authMessage = clientFirstMsg+","+serverFirstMsg+","+FinalMessage;
		let clientSign = crypto.createHmac(hashAlgorithm, storedKey).update(authMessage).digest();
		let clientProof = Buffer.alloc(clientKey.length); for(let i=0;i<clientProof.length;i++){ clientProof[i] = clientKey[i] ^ clientSign[i]; } // XOR
		FinalMessage+=",p="+clientProof.toString("base64");
		body = {saslContinue: 1, conversationId, payload: Buffer.from(FinalMessage), $db: connection.authdb};
		resp = await WireReq(body, {opCode});  resp=resp.body[0];
		if(!resp.ok){ return Promise.reject("[dbmgr] MongoAuth: "+resp.codeName+": "+resp.errmsg); this.socket.destroy(); }
		if(!resp.done){ return Promise.reject("[dbmgr] MongoAuth: Authentication Not Completed."); this.socket.destroy(); }
		console.log(method+" ServerFinalResponse:", resp.payload.toString()); this.connected=true; return true;

	}if(method==="None"||method===null){ return true; }
	else{ return Promise.reject("[dbmgr] MongoAuth: Authentication mechanism \""+method+"\" unsuported."); }
}

function _MongoURIParse(uri){  }

async function WireReq(jsons, options={}){ if(!options.flags){ options.flags={}; } let socket;
	if(this.socket){ socket=this.socket; }else if(options.socket){ socket=options.socket; delete options.socket; }else{ return Promise.reject("WireReq: \"dbmgr\" context in function not accepted."); }
  // ==== Определяем opCode ====
	if(!options.opCode){ options.opCode=socket._wireprotocol.Q_OPCODE; let maxWireVersion=socket._wireprotocol.maxWireVersion;
		if(!Array.isArray(jsons)){ jsons=[jsons]; } let dbname=ADMDB; collectionName="$cmd"; let requery=jsons[0];
		if(options.opCode==="OP_QUERY"){
			if(jsons[0]&&jsons[0].$db){ dbname=jsons[0].$db; delete jsons[0].$db; }
			let cmdname; for(let key in jsons[0]){ cmdname=key; break; }
			if(cmdname==="find"){ collectionName=jsons[0][cmdname]; jsons[0]={};
				if(requery.skip){ options.flags.NumberToSkip=requery.skip; } options.flags.NumberToReturn=0;
				if(requery.limit){ options.flags.NumberToReturn=requery.limit; }
				jsons[0]={"$query": requery.filter}; //+ параметры OP_QUERY "$hint" и "$explain"?
				if(requery.sort){jsons[0]["$orderby"]=requery.sort;} if(requery.projection){ jsons[1]=requery.projection; } }
			console.log("debug-firstkey: ", cmdname);
			options.flags.collectionName=dbname+"."+collectionName;
		}
	}
	// ==== Добавляем в очередь ====
	let rawwire = WireMessage(options.opCode, options.flags, jsons);
	let requestId = rawwire.readInt32LE(4); cache.requests[requestId]={};
	cache.requests[requestId].promise=new Promise((resolve, reject) => {
        cache.requests[requestId].resolve = resolve; cache.requests[requestId].reject = reject;
		setTimeout(() => { reject("WireRequest: Request "+requestId+" timeout expired."); delete cache.requests[requestId]; }, 5000);
	});	socket.write(rawwire); console.log("========= SEND:",WireParse(rawwire));// SEND LOG:
	return cache.requests[requestId].promise;
}

function WireMessage(opCode=2013, flags={}, jsons){ if(typeof(opCode==="string")){ if(opCode==="OP_MSG"){ opCode=2013; }else if(opCode==="OP_QUERY"){ opCode=2004; }
 		else if(opCode==="OP_INSERT"){ opCode=2002; }else if(opCode==="OP_UPDATE"){ opCode=2001; }else if(opCode==="OP_DELETE"){ opCode=2006; } }
	let requestId = cache.requestId++; if(cache.requestId>9999999){ cache.requestId=0; } let opflags = Buffer.alloc(4); // 2-4 байта флагов (по умолчанию байты в 0)
	if(flags.raw){ opflags=myBSON.BitsWriteLE(opflags, flags.raw, 0); }

	if(opCode===2004){ if(!("NumberToSkip" in flags)){ flags.NumberToSkip=0; } if(!("NumberToReturn" in flags)){ flags.NumberToReturn=-1; }
		if(!("collectionName" in flags)){ flags.collectionName="admin.$cmd"; }
		let opquery = Buffer.alloc(8);
		opquery.writeInt32LE(flags.NumberToSkip);
		opquery.writeInt32LE(flags.NumberToReturn, 4);
		opflags=Buffer.concat([opflags,myBSON.BTypeToBin(flags.collectionName, "cstring"),opquery]); }
	if(!Array.isArray(jsons)){ jsons=[jsons]; }
	let bsons = []; for(let i in jsons){ let bson = myBSON.serialize(jsons[i]);
		if(opCode===2013){ bson=Buffer.concat([Buffer.from([1]),bson]); } bsons.push(bson); }
	if(opCode===2013){ bsons[0][0]=0; } bsons=Buffer.concat(bsons);
    let messageLength = 16 + opflags.length + bsons.length; // заголовок + флаги + документы BSON
    let header = Buffer.alloc(16);
    header.writeInt32LE(messageLength, 0);
    header.writeInt32LE(requestId, 4);
    header.writeInt32LE(0, 8); // responseTo
	header.writeInt32LE(opCode, 12);
	return Buffer.concat([header, opflags, bsons]); }

function WireParse(buff){ let offset=0; let header={}; // Парсинг заголовка
    header.messageLength = buff.readInt32LE(offset); offset+=4;
    header.requestId = buff.readInt32LE(offset); offset+=4;
    header.responseTo = buff.readInt32LE(offset); offset+=4;
    header.opCode = buff.readInt32LE(offset); offset+=4; console.log("--debug3000: OPCODE_PARSE:",header.opCode);
	let opflags={}; // Парсинг флагов
    opflags.flagsraw = buff.slice(offset, offset+4); offset+=4; opflags.flags = myBSON.BitsReadLE(opflags.flagsraw, 0);
	if(header.opCode===1){
		opflags.cursorID = myBSON.readInt64LE(buff, offset); offset+=8;
		opflags.startingFrom = buff.readInt32LE(offset); offset+=4;
		opflags.numberReturned = buff.readInt32LE(offset); offset+=4;
	}
	else if(header.opCode===2004){ let carr = myBSON.readCString(buff, offset); offset=carr[1]; opflags.collectionName = carr[0];
		opflags.NumberToSkip = buff.readInt32LE(offset); offset+=4;
		opflags.NumberToReturn = buff.readInt32LE(offset); offset+=4;
	}
	else if(header.opCode===2013){  } // для OP_MSG доп. поля не требуются
	else{ throw new Error("WireParse: opCode "+header.opCode+" unrecognized."); }
	let jsons = [];
	while (offset < header.messageLength){ let sectionType = 0;
		if(header.opCode===2013){ sectionType=buff.readUInt8(offset); offset+=1; }
        if (sectionType === 0 || sectionType === 1){ let bsonLength = buff.readInt32LE(offset);
            jsons.push(myBSON.parse(buff.slice(offset, offset + bsonLength)));
            offset += bsonLength;
        }else{ throw new Error(`WireParse: Unsupported OP_MSG section type: ${sectionType}`); }
    } return { header, opflags, body:jsons };
}

//let bson_ex = myBSON.serialize({vasso:"nani deska", hui:21,her:22.22,obj:{o:{a:"1212"}},jj:{}});
//let bson_ex = myBSON.serialize({o:"o",obj:{},vasso:{}});
let wiremsg = WireMessage(2013, flags={}, [{vasso:"nani deska", hui:21,her:22.22,obj:{o:{a:"1212"}},jj:{}},
	{ha:34, l:{j:"j", arr:[1,2,"33",Buffer.alloc(2)]}}, {arr:[31,12,"453",Buffer.alloc(2)]}, {undef:[null,undefined]}]); console.log("WireTest(body):", WireParse(wiremsg).body);

module.exports=engine;
