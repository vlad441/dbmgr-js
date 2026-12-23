## dbmgr-js v0.0.3-x Documentation

## List of Methods

- [Constructor: Create(engine?, connection?, options?)](#constructor-createengine-connection-options)
	- [dbmgr.listTables()](#dbmgrlisttables)
	- [dbmgr.get()](#dbmgrget)
	- [dbmgr.has()](#dbmgrhas)
	- [dbmgr.set()](#dbmgrset)
	- [dbmgr.update()](#dbmgrupdate)
	- [dbmgr.increment()](#dbmgrincrement)
	- [dbmgr.updateEx()](#dbmgrupdateex)
	- [dbmgr.setCollectionOpts()](#dbmgrsetcollectionopts)
	- [dbmgr.import()](#dbmgrimport)
	- [dbmgr.saveDb()](#dbmgrsavedb)
	- [dbmgr.loadDb()](#dbmgrloaddb)
- [MongoDB API specification wrapper](#mongodb-api-specification-wrapper)
	- [dbmgr.collection(collectionName)](#dbmgrcollectioncollectionname)
	- [dbmgr.getCollection()](#dbmgrgetcollection)
	- [Constructor: Collection](#constructor-collection)
		- [collection.get()](#collectionget)
		- [collection.has()](#collectionhas)
		- [collection.set()](#collectionset)
		- [collection.update()](#collectionupdate)
		- [collection.increment()](#collectionincrement)
		- [collection.updateEx()](#collectionupdateex)
		- [collection.getField()](#collectiongetfield)
		- [collection.getFields()](#collectiongetfields)
		- [collection.setField()](#collectionsetfield)
		- [collection.incField()](#collectionincfield)
		- [collection.find()](#collectionfind)
		- [collection.findOne()](#collectionfindone)
		- [collection.updateOne()](#collectionupdateone)
		- [collection.updateMany()](#collectionupdatemany)
		- [collection.replaceOne()](#collectionreplaceone)
		- [collection.replace()](#collectionreplace)
		- [collection.insertOne()](#collectioninsertone)
		- [collection.insert()](#collectioninsert)
		- [collection.insertMany()](#collectioninsertmany)
		- [collection.deleteOne()](#collectiondeleteone)
		- [collection.deleteMany()](#collectiondeletemany)
		- [collection.delete()](#collectiondelete)
		- [collection.elemsCount()](#collectionelemscount)
		- [collection.count()](#collectioncount)
		- [collection.countDocuments()](#collectioncountdocuments)
		- [collection.stats()](#collectionstats)
		- [collection.sqlQuery()](#collectionsqlquery)
		- [collection.sqlFind()](#collectionsqlfind)
		- [collection.sqlCount()](#collectionsqlcount)
	- [DBMgr.sqltools](#dbmgrsqltools)
	- [dbmgr.connect()](#dbmgrconnect)
	- [dbmgr.close()](#dbmgrclose)
	- [dbmgr.listDatabases()](#dbmgrlistdatabases)
	- [dbmgr.listCollections()](#dbmgrlistcollections)
	- [dbmgr.createCollection()](#dbmgrcreatecollection)
	- [dbmgr.dropCollection()](#dbmgrdropcollection)
	- [dbmgr.find()](#dbmgrfind)
	- [dbmgr.findOne()](#dbmgrfindone)
	- [dbmgr.updateOne()](#dbmgrupdateone)
	- [dbmgr.updateMany()](#dbmgrupdatemany)
	- [dbmgr.replaceOne()](#dbmgrreplaceone)
	- [dbmgr.replace()](#dbmgrreplace)
	- [dbmgr.insertOne()](#dbmgrinsertone)
	- [dbmgr.insertMany()](#dbmgrinsertmany)
	- [dbmgr.insert()](#dbmgrinsert)
	- [dbmgr.deleteOne()](#dbmgrdeleteone)
	- [dbmgr.deleteMany()](#dbmgrdeletemany)
	- [dbmgr.elemsCount()](#dbmgrelemscount)
	- [dbmgr.countDocuments()](#dbmgrcountdocuments)
	- [dbmgr.count()](#dbmgrcount)
	- [dbmgr.stats()](#dbmgrstats)

## Constructor: Create(engine?, connection?, options?)
`DBMgr.Create()` returns a `dbmgr` instance. The default engine is `ram`.

The third argument `options` is reserved. Available operations depend on the engine.

- `engine` *{String}* `ram`, `mongodb`, `mysql`, `rpc-client`.
- `connection` *{Object}* Connection data for a remote repository (if the specified engine uses such a repository).
	- `uri` *{String}* Connection via uri to the `mongodb` database. If this parameter is specified, other parameters are ignored.
	- `host` *{String}* Address or IP of the host.
	- `port` *{Number}* Port number.
	- `dbname` *{String}* Database name.
	- `login` *{String}* Login for authentication.
	- `pass` *{String}* Password for authentication.
	- `tls` *{Boolean}* Use a connection via TLS. Default: true.
	- `tlsAllowInvalidCertificates` *{Boolean}* Accept self-signed certificates. Default: true.

```js
const DBMgr = require("./dbmgr.js");
const dbmgr = DBMgr.Create();
const users = dbmgr.collection("users");

(async function(){
	await users.insert({id:"u1", name:"Alex", balance:100});
	await users.incField("u1", "balance", -25);
	console.log(await users.getField("u1", "balance")); // 75
	console.log(await dbmgr.has("users", "u1")); // true
})();
```

### dbmgr.listTables()
Alias of [dbmgr.listCollections()](#dbmgrlistcollections).

### dbmgr.get()
`dbmgr.get(collectionName, id, fields={})` — returns a document by `id` or `null`. Use `{name:1}` to include fields or `{balance:0}` to exclude them.

### dbmgr.has()
`await dbmgr.has(collectionName, id)` — `true` / `false`. Requests only `id`.

### dbmgr.set()
`dbmgr.set(collectionName, id, document={})` — `replaceOne(collectionName, {id}, document, {upsert:true})`. Replaces the entire document or inserts a new one. Use `update()` to change individual fields.

### dbmgr.update()
`dbmgr.update(collectionName, filter, data)` — `updateOne(collectionName, filter, {$set:data})`.

For `update()` and `increment()`, a `String`, `Number` or `BigInt` value becomes `{id:value}`. Each method returns the engine’s `updateOne()` result.

### dbmgr.increment()
`dbmgr.increment(collectionName, filter, data)` — `updateOne(collectionName, filter, {$inc:data})`.

Adds deltas to numeric fields of the first match. Requires engine support for `$inc`.

### dbmgr.updateEx()
`dbmgr.updateEx(collectionName, filter, update)` — passes operators directly to `updateOne()` without wrapping them in `$set`. To match an ID, pass an object `{id}`.

```js
await dbmgr.update("users", "u1", {name:"Max"});
await dbmgr.increment("users", "u1", {balance:50});
await dbmgr.updateEx("users", {id:"u1"}, {$set:{active:true}, $inc:{balance:-10}});
```

### dbmgr.setCollectionOpts()
`dbmgr.setCollectionOpts(collectionName, opts={})` — updates an existing collection’s options and returns `true` synchronously. RAM defaults to `autoincrement:true` and `nextid:0`.

`dbmgr.setCollectionOpts("users", {autoincrement:true, nextid:100});`

### dbmgr.import()
`await dbmgr.import(srcMgr)` — reads collections from `srcMgr` and calls `createCollection()` and `insertMany()` on the current instance. Collections are processed concurrently and loaded into memory in full.

`import()`, `saveDb()` and `loadDb()` return `Promise<{collections, elems}>`. Counts refer to input collections and documents.

### dbmgr.saveDb()
`await dbmgr.saveDb(path="./db.cbor")` — collects all documents as `{collectionName:[...]}` and starts writing CBOR. The promise resolves before the write completes. Errors from the `fs.writeFile()` callback are ignored.

### dbmgr.loadDb()
`await dbmgr.loadDb(path="./db.cbor")` — reads CBOR synchronously, creates collections and calls `insertMany()` without awaiting it. Existing data is retained. `elems` does not confirm successful insertion.

## MongoDB API specification wrapper
These methods are a partial imitation of the [specification](https://mongodb.github.io/node-mongodb-native/6.1/classes/Db.html) of the MongoDB API, allowing the use of the same syntax when switching between different databases.

### dbmgr.collection(collectionName)
- `collectionName` {String} Name of the collection.

Calls the constructor [Constructor: Collection](#constructor-collection)
### dbmgr.getCollection()
Alias for the method [dbmgr.collection()](#dbmgrcollectioncollectionname)

### Constructor: Collection
`new DBMgr.Collection(dbmgr, "users")` is equivalent to `dbmgr.collection("users")`. RAM creates a missing collection automatically. Methods use `this.cName` as the first manager argument.

##### collection.get()
`collection.get(id, fields={})` — [dbmgr.get()](#dbmgrget)

##### collection.has()
`collection.has(id)` — [dbmgr.has()](#dbmgrhas)

##### collection.set()
`collection.set(id, document={})` — [dbmgr.set()](#dbmgrset)

##### collection.update()
`collection.update(filter, data)` — [dbmgr.update()](#dbmgrupdate)

##### collection.increment()
`collection.increment(filter, data)` — [dbmgr.increment()](#dbmgrincrement)

##### collection.updateEx()
`collection.updateEx(filter, update)` — [dbmgr.updateEx()](#dbmgrupdateex)

##### collection.getField()
`collection.getField(id, field)` — returns a top-level field value. A missing document yields `null`, a missing field yields `undefined`.

##### collection.getFields()
`collection.getFields(field)` — collects one field into an array via `mgr.raw.find()`. The default RAM manager has no `mgr.raw`. For RAM use

```js
const names = (await users.find({}, {fields:{name:1}})).map(u => u.name);
```

##### collection.setField()
`collection.setField(id, field, value)` — `collection.update(id, {[field]:value})`.

`await users.setField("u1", "name", "Alex");`

##### collection.incField()
`collection.incField(id, field, value)` — `collection.increment(id, {[field]:value})`.

`await users.incField("u1", "balance", -25);`

##### collection.find()
`collection.find(filter={}, options={})` — [dbmgr.find()](#dbmgrfind)

##### collection.findOne()
`collection.findOne(filter={}, options={})` — [dbmgr.findOne()](#dbmgrfindone)

##### collection.updateOne()
`collection.updateOne(filter={}, update={})` — [dbmgr.updateOne()](#dbmgrupdateone)

##### collection.updateMany()
`collection.updateMany(filter={}, update={})` — [dbmgr.updateMany()](#dbmgrupdatemany)

##### collection.replaceOne()
`collection.replaceOne(filter={}, replacement={}, options={})` — [dbmgr.replaceOne()](#dbmgrreplaceone)

##### collection.replace()
`collection.replace(filter={}, replacement={}, options={})` — [dbmgr.replaceOne()](#dbmgrreplaceone)

##### collection.insertOne()
`collection.insertOne(document={}, options={})` — [dbmgr.insertOne()](#dbmgrinsertone)

##### collection.insert()
`collection.insert(document={}, options={})` — [dbmgr.insertOne()](#dbmgrinsertone)

##### collection.insertMany()
`collection.insertMany(documents, options={})` — [dbmgr.insertMany()](#dbmgrinsertmany). The wrapper does not forward `options`.

##### collection.deleteOne()
`collection.deleteOne(filter={})` — [dbmgr.deleteOne()](#dbmgrdeleteone)

##### collection.deleteMany()
`collection.deleteMany(filter={})` — [dbmgr.deleteMany()](#dbmgrdeletemany)

##### collection.delete()
`collection.delete(filter={})` — [dbmgr.deleteOne()](#dbmgrdeleteone). Also accepts an `id`. An empty filter deletes the first document.

##### collection.elemsCount()
`collection.elemsCount(filter={})` — [dbmgr.elemsCount()](#dbmgrelemscount)

##### collection.count()
`collection.count(filter={})` — [dbmgr.elemsCount()](#dbmgrelemscount)

##### collection.countDocuments()
`collection.countDocuments(filter={})` — [dbmgr.elemsCount()](#dbmgrelemscount)

##### collection.stats()
`collection.stats()` — [dbmgr.stats()](#dbmgrstats)

The next three methods require `mgr.sql()` (available in `mysql`, absent in `ram`). SQL fragments are interpolated verbatim. Use trusted values only.

##### collection.sqlQuery()
`collection.sqlQuery(queryStr="", fields="*")` — `SELECT <fields> FROM <collection> <queryStr>`.

##### collection.sqlFind()
`collection.sqlFind(condStr="", fields="*")` — `SELECT <fields> FROM <collection> [WHERE <condStr>]`.

##### collection.sqlCount()
`collection.sqlCount(condStr="")` — `SELECT COUNT(*) FROM <collection> [WHERE <condStr>]`. Returns the raw `mgr.sql()` result without extracting a number.

### DBMgr.sqltools
Module helpers. `SQLCondsToFilter()` converts conditions without `WHERE` to a `find()` filter. Only a subset of SQL is supported.

```js
const filter = DBMgr.sqltools.SQLCondsToFilter("balance >= 50");
const items = await users.find(filter);
```

Other exports include `SQL_to_MQL(sql)`, `MQL_to_SQL(cmd, cName, filter, opts, doc)`, `MQL_filter(filter)`.

### dbmgr.connect()
Establishes a connection to the database. After the connection is established, other operations with the database can be performed.
**Returns**: `Promise {Boolean}`

### dbmgr.close()
Closes the connection to the database.
**Returns**: `Promise {Boolean}`

### dbmgr.listDatabases()
Returns a list of databases.
**Returns**: `Promise {Array<String>}`

### dbmgr.listCollections()
Returns a list of all collections in the current database.
**Returns**: `Promise {Array<String>}`

### dbmgr.createCollection()
- `collectionName` {String} Collection name.
- `options` *{Object}* Additional collection parameters.

Creates a new collection with the specified name. If the collection already exists, the method returns false. Otherwise, it creates a collection and returns true.
**Returns**: `Promise {Boolean}`

### dbmgr.dropCollection()
- `collectionName` {String} Collection name.

Deletes the collection with the specified name. If the collection exists, it is deleted, and the method returns true. Otherwise, it returns false.
**Returns**: `Promise {Boolean}`

### dbmgr.find()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Document filtering criteria.
- `options` *{Object}* [Search options](https://mongodb.github.io/node-mongodb-native/6.1/interfaces/FindOptions.html).

Searches for documents in the collection based on the specified filter and options. Returns an array of found documents.
**Returns**: `Promise {Array<Document>}`

### dbmgr.findOne()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Document filtering criteria.
- `options` *{Object}* [Search options](https://mongodb.github.io/node-mongodb-native/6.1/interfaces/FindOptions.html).

Searches for a document in the collection based on the specified filter and options. Returns the first found document or null if no matches are found.
**Returns**: `Promise {Document<Object>|null}`

### dbmgr.updateOne()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Criteria for filtering documents.
- `update` *{Object}* Update operations for the filtered documents.

Updates the first found document in the collection based on the specified filter and update instructions. Returns the number of updated documents.
**Returns**: `Promise {Object}`

### dbmgr.updateMany()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Criteria for filtering documents.
- `update` *{Object}* Update operations for the filtered documents.

Updates documents in the collection based on the specified filter and update instructions. Returns the number of updated documents.
**Returns**: `Promise {Object}`

### dbmgr.replaceOne()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Criteria for filtering documents.
- `replacement` *{Object}* Document for replacement.
- `options` *{Object}* Additional options.

Replaces the first found document in the collection.
**Returns**: `Promise {Object}`

### dbmgr.replace()
Alias for [dbmgr.replaceOne()](#dbmgrreplaceone)

### dbmgr.insertOne()
- `collectionName` *{String}* Collection name.
- `document` *{Object}* Document for insertion.

Inserts a new document into the collection.
**Returns**: `Promise {Object}`

### dbmgr.insertMany()
- `collectionName` *{String}* Collection name.
- `documents` {Array<*Object*>} Documents for insertion.

Inserts multiple documents into the collection.
**Returns**: `Promise {Object}`

### dbmgr.insert()
Alias for [dbmgr.insertOne()](#dbmgrinsertone)

### dbmgr.deleteOne()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Criteria for filtering documents.

Deletes the first found document from the collection based on the specified filter. Returns the number of deleted documents.
**Returns**: `Promise {Object}`

### dbmgr.deleteMany()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Criteria for filtering documents.

Deletes documents from the collection based on the specified filter. Returns the number of deleted documents.
**Returns**: `Promise {Object}`

### dbmgr.elemsCount()
- `collectionName` *{String}* Collection name.
- `filter` *{Object}* Criteria for filtering documents.

Counts documents in the collection based on the specified filter.
**Returns**: `Promise {Number}`

### dbmgr.countDocuments()
Alias for [dbmgr.elemsCount()](#dbmgrelemscount)

### dbmgr.count()
Alias for [dbmgr.elemsCount()](#dbmgrelemscount)

### dbmgr.stats()
- `collectionName` *{String}* Collection name.

Returns statistics for the specified collection. If `collectionName` is not specified, it returns statistics for the entire database.
**Returns**: `Promise {Object}`
