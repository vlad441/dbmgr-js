[![NPM Version][npm-version-image]][npm-url] [![Node.js Version][node-image]][node-url] [![README-ru][readme-en-link]](README-EN.md) [![README-en][readme-ru-link]](README.md)

This library is an attempt to implement a universal wrapper for storing and working with data, aiming to include methods from popular databases, for example `mongodb`.
This wrapper aims to simplify working with databases by providing a unified interface, while also offering its own solutions.

- [Supported Implementations](#supported-implementations)
- [Example](#example)
- [Supported APIs](#supported-apis)

## Supported Implementations
dbmgr-js allows plugging in external `engine` modules imported from `./engines`.
Any of these modules must implement the methods listed in [Supported APIs](#supported-apis).
Currently, the following implementations are available:
- `ram` — an in-memory implementation that mostly mimics MongoDB behavior.
- `mongodb` — contains a minimal MongoDB driver implementation.
- `mysql` — contains a minimal MySQL driver implementation.

## Example
```js
let DBMgr = require("dbmgr-js");
const performance = require("perf_hooks").performance;

let dbmgr = DBMgr.Create(); // "ram" engine is used by default

let mongo_conn = { // your mongodb connection data;
	host: "", port: 27017, dbname: "",
	login: "", pass: "", };

(async function(){
	await example(); // operations are performed directly in memory
	dbmgr = DBMgr.Create("mongodb", mongo_conn); // switching the database
	example(); // wrapper methods remain the same
})();

async function example(){ console.log("============ Engine: ", dbmgr.engine); let time1=performance.now();
	let resp = await dbmgr.connect(); console.log(TimeToMs(performance.now()-time1), "connect:", resp); time1=performance.now();
	resp = await dbmgr.createCollection("test1"); console.log(TimeToMs(performance.now()-time1), "createCollection:", resp); time1=performance.now();
	resp = await dbmgr.insert("test1", {value: "test33", values:{subvalue:33}}); console.log(TimeToMs(performance.now()-time1), "insert:", resp);
	let collection = dbmgr.collection("test1"); time1=performance.now();
	resp = await collection.insert({value: "thevalue", values:{subvalue:13}}); console.log(TimeToMs(performance.now()-time1), "insert:", resp); time1=performance.now();
	resp = await collection.find({"values.subvalue":{$gt:30}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find:", resp); time1=performance.now();
	resp = await collection.find({value:{$regex:"the"}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find:", resp); time1=performance.now();
	resp = await dbmgr.dropCollection("test1"); console.log(TimeToMs(performance.now()-time1), "dropCollection:", resp);
	resp = await dbmgr.close(); console.log(TimeToMs(performance.now()-time1), "disconnected:", resp);
}
```

## Supported APIs
At the moment, only a partial implementation of the [specification](https://mongodb.github.io/node-mongodb-native/6.1/classes/Db.html) of the MongoDB API is supported.
You can learn more about the implemented methods in the [documentation](docs/dbmgr-en.md).

[npm-version-image]: https://img.shields.io/npm/v/dbmgr-js.svg?logo=npm
[npm-url]: https://www.npmjs.com/package/dbmgr-js
[node-image]: https://img.shields.io/badge/node-%3E=8-brightgreen.svg
[node-url]: https://nodejs.org/en/download
[readme-en-link]: https://img.shields.io/badge/lang-English%20%F0%9F%87%AC%F0%9F%87%A7-white
[readme-ru-link]: https://img.shields.io/badge/%D1%8F%D0%B7%D1%8B%D0%BA-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9%20%F0%9F%87%B7%F0%9F%87%BA-white
