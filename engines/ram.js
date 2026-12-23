class Collection {
	constructor(name="", opts={}){
		this.name = name;
		this.opts = { autoincrement: opts.autoincrement, nextid: 0 };
		this.indexes = {};
		this.lastUpd = null;
		this.data = {};
		
		if(opts.autoincrement===undefined){ this.opts.autoincrement=true; }
	}
}

class RamCollection extends Collection { constructor(name="", opts={}){ super(name, opts); } }

let engine = {
	async connect(){ this.connected=true; return true; },
	async close(){ this.connected=false; return true; },
	
	//async get(cName="", id){ if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; } return this.collections[cName].data[id]; },
	
	// ====== mongodb wrapper (partial specification) ======
	async listDatabases(){ return []; }, // Resp: [ 'admin', 'local', 'db1', ... , "dbN" ];
	async listCollections(){ return Object.keys(this.collections); }, // Resp: [ 'collection1', ... , "collectionN" ];
	async createCollection(name="", options={}){ if(!this.collections[name]){ this.collections[name] = new RamCollection(name, options); return true; }else{ return false; } },
	async dropCollection(name="", options={}){ if(this.collections[name]){ delete this.collections[name]; return true; }else{ return false; } },
	
	// === CRUD wrapper ===
	// TODO: lastUpdated parameter in tables
	async find(cName, filter={}, options={}){ let result = []; if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; }
		let cData = this.collections[cName].data;
		if(FastCheckID(filter)){ if(cData[filter.id]){ result.push(cData[filter.id]); }else{ return []; } }
		else{
			for(let key in cData){
				if(mongo_match(cData[key], filter)){ if(options.skip && options.skip>0){ options.skip--; continue; }
					result.push(cData[key]);
					if(options.limit&&result.length>=options.limit&&!("sort" in options)&&!("nativesort" in options)){ break; } }
			}
			if(options.sort){ let [sortField, sortOrder] = Object.entries(options.sort)[0]; quickSort_v2(result, sortField.split("."), sortOrder); }
			if(options.ntsort){ let [sortField, sortOrder] = Object.entries(options.nativesort)[0]; sortField=sortField.split(".");
				result.sort((a, b) => { let valueA = _getNestedValue(a, sortField); let valueB = _getNestedValue(b, sortField);
					if (valueA < valueB) return sortOrder === -1 ? 1 : -1;
					if (valueA > valueB) return sortOrder === -1 ? -1 : 1; return 0; });
			}
		}
		if(options.limit&&result.length>options.limit){ result=result.slice(0, options.limit); }
		if(options.fields){ result = result.map(doc => mongo_projectFields(doc, options.fields)); } return result; //return Object.freeze(result);?
	},

	async findOne(cName, filter, options={}){ options.limit=1;
		let resp = await this.find(cName, filter, options); if(resp.length<=0){ return null; }else{ return resp[0]; } },

	insert(cName, document, options={}){ return this._insertDocuments(cName, [document], options, false); },
	insertMany(cName, documents, options={}){ return this._insertDocuments(cName, documents, options, true); },
	insertOne(cName, document, options={}){ return this._insertDocuments(cName, [document], options, false); },
	async _insertDocuments(cName, documents=[], options={}, insertMany = false){ resp={inserted:0, insertedIds:[], ok:false};
	    if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; }
	    for(let doc of documents){ doc=FastClone(doc); //Cloning an object to eliminate potential problems with references
			let id = doc.id; if(id===undefined){ id=this._assignID(cName); } let cData = this.collections[cName].data;
			if(id in cData){
				if(this.collections[cName].opts.autoincrement&&!("id" in doc)){
					await this._CalcNextID(cName); id=this._assignID(cName); }
				if(id in cData){ resp.reason="duplicate id in collection "+cName+": (id: "+id+")"; return resp; } }
			if(id!==undefined){ doc.id = id; } cData[id] = doc; resp.insertedIds.push(id);
			resp.inserted++; if(!insertMany) break;
	    } if(resp.insertedIds.length===1){ resp.insertedId=resp.insertedIds[0]; } resp.ok=true; return resp;
	},

	async updateOne(cName, filter, update){ return this._updateDocuments(cName, filter, update, false); },
	async updateMany(cName, filter, update){ return this._updateDocuments(cName, filter, update, true); },
	_updateDocuments(cName, filter, update, multi=false){ let matched = 0, modified = 0;
		if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; }
		let cData = this.collections[cName].data;
		for(let key in cData){
		    if(mongo_match(cData[key], filter)){ matched++;
			  if(mongo_applyUpdate(cData[key], update)){ modified++; } if(!multi) break; }
		} return { ok:modified?true:false, matched, modified };
	},

 	replace(cName, filter={}, replacement={}, options={}){ return this._replaceDocuments(cName, filter, replacement, options); },
	replaceOne(cName, filter={}, replacement={}, options={}){ return this._replaceDocuments(cName, filter, replacement, options); },
	async _replaceDocuments(cName, filter={}, replacement={}, options={}, multi=false){ let resp={ modified:0, upserted:0, matched:0, ok:false };
		if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; }
		let cData = this.collections[cName].data;
        for(let key in cData){
			if(mongo_match(cData[key], filter)){
				if(replacement.id && replacement.id !== key){ resp.reason="Cannot replace the id field of the document"; return resp; }
				replacement.id = key; cData[key] = replacement;
				resp.matched++; resp.modified++; if (!multi) break;
			}
		}
		if(resp.matched === 0 && options.upsert){ if(filter.id &&!("id" in replacement)){ replacement.id=filter.id; }
			let resp1 = await this._insertDocuments(cName, [replacement], false); resp.upserted=resp1.inserted;
			resp.upsertedIds=resp1.insertedIds; if(resp1.insertedIds.length===1){ resp.upsertedId=resp1.insertedId; } }
		resp.ok=true; return resp;
    },

	async deleteOne(cName, filter={}){ return this._deleteDocuments(cName, filter, true); },
    async deleteMany(cName, filter={}){ return this._deleteDocuments(cName, filter, false); },
    _deleteDocuments(cName, filter={}, isdeleteOne = false){ let deleted = 0;
	    if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; }
		let cData = this.collections[cName].data;
        for(let key in cData){
            if(mongo_match(cData[key], filter)){ delete cData[key]; deleted++; if(isdeleteOne){ break; } }
        } return { ok:deleted?true:false, deleted };
    },
	countDocuments(cName, filter={}){ return this.elemsCount(cName, filter); },

	async stats(cName){ if(cName===undefined||cName===null||cName===""){ return this._CalcStats(); }
		else{ return this._CalcCollectionStats(cName); } return resp; },

	// ====== other functions =====
	count(cName, filter={}){ return this.elemsCount(cName, filter); },
	async elemsCount(cName, filter={}){ let counter=0;
		if(!this.collections[cName]){ throw "Collection \""+cName+"\" not exists"; return; }
		let cData = this.collections[cName].data;
		for(let key in cData){
			if(mongo_match(cData[key], filter)){ counter++; }
		} return counter; },
		
	_CalcCollectionStats(cName, fnCalc=_CalcSizeOfDucument){
		let resp={ns:"ram."+cName,size:0,count:0,avgObjSize:0,storageSize:0,totalIndexSize:0,totalSize:0};
		if(!this.collections[cName]){ resp.ns=null; return resp; }
		let cData = this.collections[cName].data;
	    for(let id in cData){ resp.count++; resp.size += fnCalc(cData[id]); }
		resp.totalSize = resp.storageSize = resp.size; resp.avgObjSize=Math.floor(resp.size/resp.count);
		if(isNaN(resp.avgObjSize)){ resp.avgObjSize=0; } return resp; },
		
	_CalcStats(fnCalc=_CalcSizeOfDucument){ this._stats.collections=this._stats.dataSize=0; let docscount=0; let calcresp={};
	    for(let name in this.collections){ calcresp=this._CalcCollectionStats(name, fnCalc); this._stats.collections++;
					this._stats.dataSize += calcresp.size; docscount+=calcresp.count; }
			this._stats.totalSize = this._stats.storageSize = this._stats.dataSize;
			this._stats.avgObjSize=Math.floor(this._stats.dataSize/docscount);
			if(isNaN(this._stats.avgObjSize)){ this._stats.avgObjSize=0; } return this._stats; },
	_stats:{ collections: 0, avgObjSize: 0, dataSize: 0, storageSize: 0, indexes: 0, indexSize: 0, totalSize: 0 },
	users:{
		async list(dbname, options={}){ return []; },
		async create(user, options={}){ return []; },
		async drop(user){ return []; },
		async setPassword(user, newpass){ return []; },
		async setRoles(user, roles=[]){ return []; },
		async grantRoles(user, roles=[]){ return []; },
		async revokeRoles(user, roles=[]){ return []; },
		async getRolesList(){ return ["root"]; },
	}, quickSort: quickSort_v2,
	//_newCollection(name, opts={}){ return new Collection(name, opts); },
};

// ======================== Engine functions ========================

function FastCheckID(filter={}){ return typeof(filter.id)==="number"||typeof(filter.id)==="string"; }

function mongo_match(document, filter){
	for (let key in filter){
		if (key.startsWith('$')){
			switch (key) {
				case '$and':
					for (let subQuery of filter[key]) {
						if (!mongo_match(document, subQuery)) {
							return false;
						}
					} break;
				case '$or': let orMatch = false;
					for (let subQuery of filter[key]) {
						if (mongo_match(document, subQuery)){
							orMatch = true; break;
						}
					} return orMatch; break;
				default: return false;
			}
		}
		else if (typeof filter[key] === 'object' && !Array.isArray(filter[key])){ return mongo_matchField(_getNestedValue(document, key), filter[key], key); }
		else if (document[key] !== filter[key]){ return false; }
	} return true; }

function mongo_matchField(value, conditions){
	for (let operator in conditions){
		switch (operator){
			case "$eq":  if (value !== conditions[operator]) return false; break;
			case "$gt":  if (value <= conditions[operator]||isNaN(Number(value))) return false; break;
			case "$gte": if (value < conditions[operator]||isNaN(Number(value))) return false; break;
			case "$lt":  if (value >= conditions[operator]||isNaN(Number(value))) return false; break;
			case "$lte": if (value > conditions[operator]||isNaN(Number(value))) return false; break;
			case "$ne":  if (value === conditions[operator]) return false; break;
			case '$regex': if(!(new RegExp(conditions[operator])).test(value)){ return false; } break;
			case '$in': if(!(new Set(conditions[operator])).has(value)){ return false; } break;
			case "$nin": if((new Set(conditions[operator])).has(value)){ return false; } break;
		    case "$exists":
		  	    if (conditions[operator] && value === undefined) return false;
			    if (!conditions[operator] && value !== undefined) return false; break;
		    case "$type": if(typeof(value) !== conditions[operator]){ return false; } break;
		    case "$all":  for (let item of conditions[operator]){ if (!value.includes(item)) return false; } break;
		    case "$elemMatch": if(!Array.isArray(value)) continue; let matchFound = false;
			    for (let item of value){
				    if (typeof item === "object"){ if (mongo_match(item, conditions[operator])){ matchFound = true; break; } }
					else{ if(item === conditions[operator]){ matchFound = true; break; } }
			    } if (!matchFound) return false; break;
		    case "$size": if (value.length !== conditions[operator]) return false; break;
			default: return value===conditions[operator]; break;
		}
	} return true;
}

function mongo_projectFields(document, fields){ document=FastClone(document); let projected = {};

    let inclusionFields = Object.keys(fields).filter(key => fields[key] === 1);
    let exclusionFields = Object.keys(fields).filter(key => fields[key] === 0);

    if (inclusionFields.length > 0 && exclusionFields.length > 0) {
        // MongoDB позволяет исключать только поле _id, когда другие поля включены
        if (!(exclusionFields.length === 1 && exclusionFields[0] === 'id')) {
            throw new Error('Cannot mix include and exclude fields, except to exclude id.');
        }
    }

    if (inclusionFields.length > 0){
        for (let key of inclusionFields){ let keys = key.split('.'); let currentValue = document;
            for (let part of keys) {
                if (currentValue[part] === undefined) {
                    currentValue = undefined;
                    break;
                }
                currentValue = currentValue[part];
            }
            if (currentValue !== undefined) {
                let target = projected;
                for (let i = 0; i < keys.length - 1; i++) {
                    if (!target[keys[i]]){ target[keys[i]] = {}; }
                    target = target[keys[i]];
                }
                target[keys[keys.length - 1]] = currentValue;
            }
        }
        // Если _id не указано, добавим его по умолчанию
        if (!("id" in fields)){ projected['id'] = document['id']; }
    }else{
        projected = {...document};
        for (let key of exclusionFields) {
            const keys = key.split('.');
            let target = projected;
            for (let i = 0; i < keys.length - 1; i++) {
                if (target[keys[i]] === undefined){ break; }
                target = target[keys[i]];
            }
            delete target[keys[keys.length - 1]];
        }
    }
    return projected;
}

function mongo_applyUpdate(document, update){ ismodified=false;
    for (let operator in update){
        switch (operator){
            case '$set': {
                for(let key in update.$set){ _setNestedValue(document, key, update.$set[key]); } 
				ismodified=true; break; }
            case '$inc': { // Инкремент
                for (let key in update.$inc){
                    let currentVal = _getNestedValue(document, key) || 0;
                    if(typeof currentVal === 'number'){ _setNestedValue(document, key, currentVal + update.$inc[key]); }
				} ismodified=true; break; }
			case '$mul': { // Умножение
                for (let key in update.$mul){
                    let currentVal = _getNestedValue(document, key) || 0;
                    if(typeof currentVal === 'number'){ _setNestedValue(document, key, currentVal * update.$mul[key]); }
				} ismodified=true; break; }
			case '$unset': { // Удаление полей
                for(let key in update.$unset){ let parts = key.split('.'); let target = document;
					console.log("$unset:", parts);
                    for(let i = 0; i < parts.length-1; i++){ target = target[parts[i]]; if(!target) break; }
					console.log("$unset:", parts[parts.length-1], target);
                    if(target && parts[parts.length-1] in target){ delete target[parts[parts.length-1]]; ismodified = true; }
                } break; }
			case '$push': { // Добавление в массив
                for (let key in update.$push){ let arr = _getNestedValue(document, key);
                    if(arr === undefined){ _setNestedValue(document, key, [update.$push[key]]); ismodified = true; } 
					else if(Array.isArray(arr)){ arr.push(update.$push[key]); ismodified = true; }
                } break; }
			case '$pop': { // Удаление из начала или конца массива
				for(let key in update.$pop){ let arr = _getNestedValue(document, key);
					if(Array.isArray(arr) && arr.length > 0){
						if(update.$pop[key] === 1){ arr.pop(); ismodified = true; } // Удалить последний
						else if(update.$pop[key] === -1){ arr.shift(); ismodified = true; } } //Удалить первый
				} break; }
        }
    } return ismodified;
}

function _getNestedValue(obj, path){ if(typeof(path)==='string'){ if (!path.includes('.')){ return obj[path]; } path = path.split('.'); }
	for(let key of path){ if(typeof(obj)!=='object'){ return obj; } obj = obj[key]; } return obj; }

function _setNestedValue(obj, path, value){ if(typeof(path)==='string'){ if (path.includes('.')){ path = path.split('.'); }else{ path=[path]; } }
    for (let i = 0; i < path.length - 1; i++){ let key = path[i];
			if(obj[key] === undefined){ obj[key] = {}; } obj = obj[key]; } obj[path[path.length - 1]] = value; }
			
//let myCBOR = require("../lib/myCBOR.js");
//function _CalcSizeOfDucument(doc){ return Buffer.from(JSON.stringify(doc), 'utf8').length; } //медленная
//function _CalcSizeOfDucument(doc){ return myCBOR.serialize(doc).length; } //самая медленная
function _CalcSizeOfDucument(doc){ return calcCBORSzOf(doc); }

function calcCBORLenSz(len=0){ if(len <= 23) return 1; if(len <= 0xFF) return 2; if(len <= 0xFFFF) return 3; if(len <= 0xFFFFFFFF) return 5; return 9; }

function calcCBORSzOf(obj){ if(obj === null || obj === undefined || typeof obj === 'boolean') return 1;
    if(typeof(obj) === 'number'){ if(Number.isInteger(obj)){ return calcCBORLenSz(Math.abs(obj)); } return 9; } // double
    if(typeof(obj) === 'string'){ const len = Buffer.byteLength(obj, 'utf8'); return calcCBORLenSz(len) + len; }
    if(Buffer.isBuffer(obj)){ return calcCBORLenSz(obj.length) + obj.length; }
    if(Array.isArray(obj)){ let size = calcCBORLenSz(obj.length); for(const item of obj) size += calcCBORSzOf(item); return size; }
    if(typeof(obj) === 'object'){ const keys = Object.keys(obj); let size = calcCBORLenSz(keys.length);
        for(const key of keys){ size += calcCBORSzOf(key); size += calcCBORSzOf(obj[key]); } return size; } return 0; }

function FastClone(doc={}, depth=0){ return {...doc}; } //JSON.parse(JSON.stringify(doc));

function quickSort_v2(items, sortField, sortOrder){
    const stack = []; let left = 0, right = items.length - 1;

    const qs_swap = (items, leftIndex, rightIndex) => {
        const temp = items[leftIndex];
        items[leftIndex] = items[rightIndex];
        items[rightIndex] = temp;
    }; stack.push(left, right);

    while (stack.length){ right = stack.pop(); left = stack.pop();
        const pivotIndex = Math.floor((left + right) / 2); let i = left, j = right;
        const pivot = _getNestedValue(items[pivotIndex], sortField);

        while (i <= j) {
            if (sortOrder >= 0){
                while (_getNestedValue(items[i], sortField) < pivot) i++;
                while (_getNestedValue(items[j], sortField) > pivot) j--; }
						else {  // sortOrder is -1
                while (_getNestedValue(items[i], sortField) > pivot) i++;
                while (_getNestedValue(items[j], sortField) < pivot) j--; }
            if (i <= j){ qs_swap(items, i, j); i++; j--; }
        }
        if (left < j) { stack.push(left, j); }
        if (i < right){ stack.push(i, right); }
    } return items; }

module.exports=engine;
