const fs = require('fs');
let rpcapi = require("./lib/rpc-server.js"); let myCBOR = require("./lib/myCBOR.js"); let sqltools = require("./lib/sql-mql.js");

function SET_ENUMERABLE(tObj, field="", value, enumerable=true){ Object.defineProperty(tObj, field, { value, writable: true, configurable: true, enumerable }); }

function Create(useengine="ram",connection={},options={}){
	let dbmgr={engine:useengine, connected:false, connection:{}, settings:{}, }; SET_ENUMERABLE(dbmgr, "collections", {}, false);
	dbmgr.connection= 
	{   host: "localhost", port: 27017, dbname: "admin",
		authdb: "admin", login: "", pass: "",
		tls: true, tlsAllowInvalidCertificates: true, key: __dirname+"/engines/private.key", cert: __dirname+"/engines/public.crt",
		replicaSet: "", debug:false, uri:null, }; require("./engines/"+dbmgr.engine+".js");
	if("ssl" in connection&&!("tls" in connection)){ connection.tls=connection.ssl; }
	for(let key in connection){ dbmgr.connection[key]=connection[key]; }
	let engine; try{ engine = require("./engines/"+dbmgr.engine+".js"); }catch(err){} if(engine===undefined){ throw "[dbmgr Error] Engine \""+dbmgr.engine+"\" not found"; return; }
	Object.assign(dbmgr, apiExt, {collection, getCollection:collection, import:dbmgr_import, setCollectionOpts,
		_assignID, _CalcNextID, loadDb, saveDb}, engine, rpcapi);
	//if(dbmgr.sql===undefined){ Object.assign(dbmgr, {sql}); } 
	return dbmgr; }
	
function isFlatType(filter){ return typeof(filter)=="number"||typeof(filter)=="string"||typeof(filter)=="bigint"; }

let apiExt={}; apiExt.listTables = function(){ return this.listCollections(); };
apiExt.get = function(cName, id, fields={}){ return this.findOne(cName, {id}, {fields}); };
apiExt.set = function(cName, id, document={}){ return this.replaceOne(cName, {id}, document, {upsert:true}); };
apiExt.has = async function(cName, id){ return (await this.findOne(cName, {id}, {fields:{id:1}}))?true:false; };
apiExt.update = function(cName, filter, uData){ if(isFlatType(filter)){ filter={id:filter}; } return this.updateOne(cName, filter, {$set:uData}); };
apiExt.increment = function(cName, filter, incData){ if(isFlatType(filter)){ filter={id:filter}; } return this.updateOne(cName, filter, {$inc:incData}); };
apiExt.updateEx = function(cName, filter, update){ return this.updateOne(cName, filter, update); };
//getSchema? //for SQL Databases

class Collection {
	constructor(mgr, cName=""){ if(mgr.engine==="ram"){ if(!mgr.collections[cName]){ mgr.createCollection(cName); } }
		Object.defineProperty(this, "mgr", { value: mgr, writable: false, configurable: false, enumerable: false });
		Object.defineProperty(this, "cName", { value: cName, writable: true, configurable: false, enumerable: false }); }
		
	find(filter={}, options={}){ return this.mgr.find(this.cName, filter, options); }
	findOne(filter={}, options={}){ return this.mgr.findOne(this.cName, filter, options); }
	update(filter={}, uData={}){ if(isFlatType(filter)){ filter={id:filter}; } return this.mgr.updateOne(this.cName, filter, {$set:uData}); }
	increment(filter={}, incData={}){ if(isFlatType(filter)){ filter={id:filter}; } return this.mgr.updateOne(this.cName, filter, {$inc:incData}); }
	updateEx(filter={}, update){ return this.mgr.updateOne(this.cName, filter, update); }
	updateOne(filter={}, update={}){ return this.mgr.updateOne(this.cName, filter, update); }
	updateMany(filter={}, update={}){ return this.mgr.updateMany(this.cName, filter, update); }
	replace(filter={}, replacement={}, options={}){ return this.mgr.replaceOne(this.cName, filter, replacement, options); }
	replaceOne(filter={}, replacement={}, options={}){ return this.mgr.replaceOne(this.cName, filter, replacement, options); }
	insert(document={}, options={}){ return this.mgr.insertOne(this.cName, document, options); }
	insertOne(document={}, options={}){ return this.mgr.insertOne(this.cName, document, options); }
	insertMany(documents={}, options={}){ return this.mgr.insertMany(this.cName, documents); }
	delete(filter={}){ if(isFlatType(filter)){ filter={id:filter}; } return this.mgr.deleteOne(this.cName, filter); }
	deleteOne(filter={}){ return this.mgr.deleteOne(this.cName, filter); }
	deleteMany(filter={}){ return this.mgr.deleteMany(this.cName, filter); }
	elemsCount(filter={}){ return this.mgr.elemsCount(this.cName, filter); }
	count(filter={}){ return this.mgr.elemsCount(this.cName, filter); }
	countDocuments(filter={}){ return this.mgr.elemsCount(this.cName, filter); }
	stats(){ return this.mgr.stats(this.cName); }
	
	get(id, fields={}){ return this.mgr.findOne(this.cName, {id}, {fields}); }
	set(id, document={}){ return this.mgr.replaceOne(this.cName, {id}, document, {upsert:true}); }
	async has(id){ return (await this.mgr.findOne(this.cName, {id}, {fields:{id:1}}))?true:false; }
	async getField(id, field=""){ let r=(await this.mgr.findOne(this.cName, {id}, {fields:{[field]:1}})); return r?r[field]:null; }
	async getFields(field=""){ let r = await this.mgr.raw.find({}, {fields:{[field]:1}}); return r.map(item => item[field]); }
	setField(id, field="", value){ return this.mgr.updateOne(this.cName, {id}, {$set:{[field]:value}}); }
	incField(id, field="", value){ return this.mgr.updateOne(this.cName, {id}, {$inc:{[field]:value}}); }
	
	sqlQuery(queryStr="", fields="*"){ return this.mgr.sql("SELECT "+fields+" FROM "+this.cName+" "+queryStr); }
	sqlFind(condStr="", fields="*"){ return this.mgr.sql("SELECT "+fields+" FROM "+this.cName+(condStr?" WHERE "+condStr:"")); }
	sqlCount(condStr=""){ return this.mgr.sql("SELECT COUNT(*) FROM "+this.cName+(condStr?" WHERE "+condStr:"")); }
}

function collection(cName){ //const lnk=this; if(lnk.engine==="ram"){ if(!lnk.collections[cName]){ lnk.createCollection(cName); } }
	return new Collection(this, cName);
	/*return {
		find: (filter={}, options={}) => lnk.find(cName, filter, options),
		findOne: (filter={}, options={}) => lnk.findOne(cName, filter, options),
		update: (filter={}, uData={}) => lnk.updateOne(cName, filter, {$set:uData}),
		increment: (filter={}, incData={}) => lnk.updateOne(cName, filter, {$inc:incData}),
		updateEx: (filter={}, update) => lnk.updateOne(cName, filter, update),
		updateOne: (filter={}, update={}) => lnk.updateOne(cName, filter, update),
		updateMany: (filter={}, update={}) => lnk.updateMany(cName, filter, update),
		replace: (filter={}, replacement={}, options={}) => lnk.replaceOne(cName, filter, replacement, options),
		replaceOne: (filter={}, replacement={}, options={}) => lnk.replaceOne(cName, filter, replacement, options),
		insert: (document={}, options={}) => lnk.insertOne(cName, document, options),
		insertOne: (document={}, options={}) => lnk.insertOne(cName, document, options),
		insertMany: (documents={}, options={}) => lnk.insertMany(cName, documents),
		delete: (filter={}) => lnk.deleteOne(cName, filter),
		deleteOne: (filter={}) => lnk.deleteOne(cName, filter),
		deleteMany: (filter={}) => lnk.deleteMany(cName, filter), elemsCount: (filter={}) => lnk.elemsCount(cName, filter),
		countDocuments: (filter={}) => lnk.elemsCount(cName, filter), count: (filter={}) => lnk.elemsCount(cName, filter),
		stats: () => lnk.stats(cName),
		
		get: (id, fields={}) => lnk.findOne(cName, {id}, {fields}),
		set: (id, document={}) => lnk.replaceOne(cName, {id}, document, {upsert:true}),
		has: async (id) => (await lnk.findOne(cName, {id}, {fields:{id:1}}))?true:false,
		getField: async (id, field="") => { let r=(await lnk.findOne(cName, {id}, {fields:{[field]:1}})); return r?r[field]:null; },
		getFields: async (field="") => { let r = await lnk.raw.find({}, {fields:{[field]:1}}); return r.map(item => item[field]); },
		setField: (id, field="", value) => lnk.updateOne(cName, {id}, {$set:{[field]:value}}),
		incField: (id, field="", value) => lnk.updateOne(cName, {id}, {$inc:{[field]:value}}),
		
		sqlQuery: (queryStr="", fields="*") => lnk.sql("SELECT "+fields+" FROM "+this.cName+" "+queryStr),
		sqlFind: (condStr="", fields="*") => lnk.sql("SELECT "+fields+" FROM "+this.cName+(condStr?" WHERE "+condStr:"")),
		sqlCount: (condStr="") => lnk.sql("SELECT COUNT(*) FROM "+this.cName+(condStr?" WHERE "+condStr:"")),
	};*/
}

async function dbmgr_import(srcMgr){ let targetMgr=this; let resp={collections:0,elems:0};
    if(!srcMgr){ return Promise.reject("Both source dbmgr must be provided."); }

    if(typeof srcMgr.listCollections !== "function" || typeof srcMgr.find !== "function" || typeof targetMgr.insertMany !== "function"){
		return Promise.reject("Either source or target wrapper doesn't have the necessary methods for importing."); }

    const cNames = await srcMgr.listCollections();
    const tasks = cNames.map(async (cName) => { resp.collections++;
        try{ let data = await srcMgr.find(cName, {}); resp.elems+=data.length;
			 await targetMgr.createCollection(cName); await targetMgr.insertMany(cName, data);
        }catch(error){ return Promise.reject("Error importing from collection \""+cName+"\": "+error); }
    });
    await Promise.all(tasks).catch(function(err){ return Promise.reject(err); }); return resp;
}

async function loadDb(path="./db.cbor"){ let resp={collections:0,elems:0}; let ldata = myCBOR.parse(fs.readFileSync(path));
	for(let cName in ldata){ resp.collections++;
		try { await this.createCollection(cName); this.insertMany(cName, ldata[cName]); resp.elems+=ldata[cName].length; }
		catch(error){ return Promise.reject("Error loadDb from collection \""+cName+"\": "+error); } } return resp; }

async function saveDb(path="./db.cbor"){ let resp={collections:0,elems:0}; let colls={};
	const cNames = await this.listCollections(); let mgr = this;
	const tasks = cNames.map(async (cName) => { resp.collections++;
        try { colls[cName] = await mgr.find(cName, {}); resp.elems+=colls[cName].length; }
		catch(error){ return Promise.reject("Error saveDb from collection \""+cName+"\": "+error); } });
    await Promise.all(tasks).catch(function(err){ return Promise.reject(err); });
	fs.writeFile(path, myCBOR.serialize(colls), function(){}); return resp; }

function sql(sqlStr=""){ let mql = sqltools.SQL_to_MQL(sqlStr); return this[mql.cmd](mql.cName, mql.filter, mql.opts); }

//function sql(){}

function setCollectionOpts(cName, opts={}){ //if(!this.collections[cName]){ this.collections[cName] = this._newCollection(); }
	for(let key in opts){ this.collections[cName].opts[key]=opts[key]; } return true; };

function _assignID(name){ if(this.collections[name]&&this.collections[name].opts.autoincrement){
	return this.collections[name].opts.nextid++; }else{
		if(this.engine==="ram"){ return "i"+Math.random().toString(36).substr(2, 9); }else{ return; } } }

async function _CalcNextID(name){ //if(!this.collections[name]){ this.collections[name] = this._newCollection(); }
	let lastdoc = await this.findOne(name, {id:{$type:"number"}}, {sort:{id:-1},fields:{id:1}});
	if(lastdoc){ this.collections[name].opts.nextid=lastdoc.id+1; return; }
	else{ return "i"+Math.random().toString(36).substr(2, 9); } }
	
module.exports = { Create, sqltools, Collection };
// === other ===

// dbclient.db().admin().listDatabases()
// db.stats() - Размер базы в байтах.
// db.command({usersInfo: 1 }); - локальный список юзверей выбр. базы
// dbclient.db().admin().command({usersInfo: 1 }); - Список юзверей в admin db
// db.listCollections().toArray(); -  список коллекций
// db.collection("test1").find().toArray(); - список документов
// db.collection("test1").findOne(); - найти один документ
// db.collection("test1").insertOne().insertedCount; - вставить один документ
// db.collection("test1").countDocuments() - кол-во документов;
// dbclient.db().admin().addUser("adm", "123", { roles: [ { role: "root", db: "admin" } ]});
// dbclient.db().admin().removeUser("adm");
