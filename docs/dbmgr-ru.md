## dbmgr-js v0.0.3-x Documentation

## Список методов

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
- [Обертка спецификации MongoDB API](#обертка-спецификации-mongodb-api)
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
`DBMgr.Create()` возвращает экземпляр `dbmgr`. Движок по умолчанию — `ram`.

Третий аргумент `options` зарезервирован. Набор операций зависит от движка.

- `engine` *{String}* `ram`, `mongodb`, `mysql`, `rpc-client`.
- `connection` *{Object}* Данные для подключения к удаленному хранилищу (если указанный движок использует такое хранилище)
	- `uri` *{String}* Подключение через uri к базе данных `mongodb`. Если указан этот параметр, остальные параметры игнорируются.
	- `host` *{String}* Адрес или IP хоста.
	- `port` *{Number}* Номер порта.
	- `dbname` *{String}* Имя базы данных.
	- `login` *{String}* Логин для авторизации.
	- `pass` *{String}* Пароль для авторизации.
	- `tls` *{Boolean}* Использовать подключение через TLS. По умолчанию: true
	- `tlsAllowInvalidCertificates` *{Boolean}* Принимать самоподписанные сертификаты. По умолчанию: true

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
Алиас [dbmgr.listCollections()](#dbmgrlistcollections).

### dbmgr.get()
`dbmgr.get(collectionName, id, fields={})` — возвращает документ по `id` или `null`. Проекция `{name:1}` выбирает поля, `{balance:0}` исключает их.

### dbmgr.has()
`await dbmgr.has(collectionName, id)` — `true` / `false`. Запрашивает только `id`.

### dbmgr.set()
`dbmgr.set(collectionName, id, document={})` — `replaceOne(collectionName, {id}, document, {upsert:true})`. Полностью заменяет документ или вставляет новый. Для изменения отдельных полей используйте `update()`.

### dbmgr.update()
`dbmgr.update(collectionName, filter, data)` — `updateOne(collectionName, filter, {$set:data})`.

Для `update()` и `increment()` вместо фильтра можно передать `id` типа `String`, `Number` или `BigInt`. Методы возвращают результат `updateOne()` выбранного движка.

### dbmgr.increment()
`dbmgr.increment(collectionName, filter, data)` — `updateOne(collectionName, filter, {$inc:data})`.

Прибавляет значения к числовым полям первого совпадения. Требуется поддержка `$inc` движком.

### dbmgr.updateEx()
`dbmgr.updateEx(collectionName, filter, update)` — передаёт операторы в `updateOne()` без дополнительного `$set`. Для поиска по ID передайте объект `{id}`.

```js
await dbmgr.update("users", "u1", {name:"Max"});
await dbmgr.increment("users", "u1", {balance:50});
await dbmgr.updateEx("users", {id:"u1"}, {$set:{active:true}, $inc:{balance:-10}});
```

### dbmgr.setCollectionOpts()
`dbmgr.setCollectionOpts(collectionName, opts={})` — изменяет настройки существующей коллекции и сразу возвращает `true`. В `ram` по умолчанию `autoincrement:true`, `nextid:0`.

`dbmgr.setCollectionOpts("users", {autoincrement:true, nextid:100});`

### dbmgr.import()
`await dbmgr.import(srcMgr)` — читает коллекции из `srcMgr` и вызывает `createCollection()` и `insertMany()` на текущем экземпляре. Коллекции обрабатываются параллельно, документы загружаются в память целиком.

`import()`, `saveDb()` и `loadDb()` возвращают `Promise<{collections, elems}>`. Счётчики отражают число коллекций и документов во входных данных.

### dbmgr.saveDb()
`await dbmgr.saveDb(path="./db.cbor")` — собирает документы всех коллекций в объект `{имяКоллекции:[...]}` и запускает запись CBOR. Promise завершается до окончания записи. Ошибка из callback `fs.writeFile()` игнорируется.

### dbmgr.loadDb()
`await dbmgr.loadDb(path="./db.cbor")` — синхронно читает CBOR, создаёт коллекции и вызывает `insertMany()` без ожидания результата. Существующие данные не очищаются. Счётчик `elems` не подтверждает успешную вставку.

## Обертка спецификации MongoDB API
Эти методы представляют собой частичную имитацию [спецификации](https://mongodb.github.io/node-mongodb-native/6.1/classes/Db.html) MongoDB API, позволяя использовать один и тот же синтаксис при переключении между различными базами данных.

### dbmgr.collection(collectionName)
- `collectionName` {String} Название коллекции.

Вызывает конструктор [Constructor: Collection](#constructor-collection)
### dbmgr.getCollection()
Алиас для метода [dbmgr.collection()](#dbmgrcollectioncollectionname)

### Constructor: Collection
`new DBMgr.Collection(dbmgr, "users")` эквивалентен `dbmgr.collection("users")`. В `ram` отсутствующая коллекция создаётся автоматически. Методы используют `this.cName` как первый аргумент менеджера.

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
`collection.getField(id, field)` — возвращает значение поля верхнего уровня. Если документа нет, возвращает `null`, если нет поля — `undefined`.

##### collection.getFields()
`collection.getFields(field)` — собирает значения одного поля в массив через `mgr.raw.find()`. У стандартного `ram` нет `mgr.raw`. Рабочий вариант для RAM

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
`collection.insertMany(documents, options={})` — [dbmgr.insertMany()](#dbmgrinsertmany). Аргумент `options` не передаётся движку.

##### collection.deleteOne()
`collection.deleteOne(filter={})` — [dbmgr.deleteOne()](#dbmgrdeleteone)

##### collection.deleteMany()
`collection.deleteMany(filter={})` — [dbmgr.deleteMany()](#dbmgrdeletemany)

##### collection.delete()
`collection.delete(filter={})` — [dbmgr.deleteOne()](#dbmgrdeleteone). Принимает также `id`. Пустой фильтр удаляет первый документ.

##### collection.elemsCount()
`collection.elemsCount(filter={})` — [dbmgr.elemsCount()](#dbmgrelemscount)

##### collection.count()
`collection.count(filter={})` — [dbmgr.elemsCount()](#dbmgrelemscount)

##### collection.countDocuments()
`collection.countDocuments(filter={})` — [dbmgr.elemsCount()](#dbmgrelemscount)

##### collection.stats()
`collection.stats()` — [dbmgr.stats()](#dbmgrstats)

Для следующих трёх методов требуется `mgr.sql()` (есть в `mysql`, отсутствует в `ram`). Фрагменты SQL вставляются в запрос без экранирования. Используйте только доверенные значения.

##### collection.sqlQuery()
`collection.sqlQuery(queryStr="", fields="*")` — `SELECT <fields> FROM <collection> <queryStr>`.

##### collection.sqlFind()
`collection.sqlFind(condStr="", fields="*")` — `SELECT <fields> FROM <collection> [WHERE <condStr>]`.

##### collection.sqlCount()
`collection.sqlCount(condStr="")` — `SELECT COUNT(*) FROM <collection> [WHERE <condStr>]`. Возвращает результат `mgr.sql()` без извлечения числа.

### DBMgr.sqltools
Вспомогательные функции модуля. `SQLCondsToFilter()` преобразует условия без `WHERE` в фильтр для `find()`. Поддерживается подмножество SQL.

```js
const filter = DBMgr.sqltools.SQLCondsToFilter("balance >= 50");
const items = await users.find(filter);
```

Также экспортируются `SQL_to_MQL(sql)`, `MQL_to_SQL(cmd, cName, filter, opts, doc)`, `MQL_filter(filter)`.

### dbmgr.connect()
Устанавливает соединение с базой данных. После установки соединения можно выполнять другие операции с базой данных.
**Возвращает**: `Promise {Boolean}`
### dbmgr.close()
Закрывает соединение с базой данных.
**Возвращает**: `Promise {Boolean}`
### dbmgr.listDatabases()
Возвращает список баз данных.
**Возвращает**:`Promise {Array<String>}`
### dbmgr.listCollections()
Возвращает список всех коллекций в текущей базе данных.
**Возвращает**:`Promise {Array<String>}`
### dbmgr.createCollection()
- `collectionName` {String} Имя коллекции.
- `options` *{Object}* Дополнительные параметры коллекции.

Создает новую коллекцию с указанным именем. Если коллекция уже существует, метод возвращает false. В противном случае создает коллекцию и возвращает true.
**Возвращает**: `Promise {Boolean}`
### dbmgr.dropCollection()
- `collectionName` {String} Название коллекции.

Удаляет коллекцию с указанным именем. Если коллекция существует, она удаляется, и метод возвращает true. В противном случае возвращает false.
**Возвращает**: `Promise {Boolean}`
### dbmgr.find()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии фильтрации документов.
- `options` *{Object}* [Опции](https://mongodb.github.io/node-mongodb-native/6.1/interfaces/FindOptions.html) поиска.

Ищет документы в коллекции на основе указанного фильтра и опций. Возвращает массив найденных документов.
**Возвращает**:`Promise {Array<Document>}`
### dbmgr.findOne()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии фильтрации документов.
- `options` *{Object}* [Опции](https://mongodb.github.io/node-mongodb-native/6.1/interfaces/FindOptions.html) поиска.

Ищет документ в коллекции на основе указанного фильтра и опций. Возвращает первый найденный документ или null, если совпадений не найдено.
**Возвращает**: `Promise {Document<Object>|null}`
### dbmgr.updateOne()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии для фильтрации документов.
- `update` *{Object}* Операции обновления к отфильтрованным документам.

Обновляет первый найденный документ в коллекции на основе указанного фильтра и инструкций по обновлению. Возвращает количество обновленных документов.
**Возвращает**: `Promise {Object}`
### dbmgr.updateMany()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии для фильтрации документов.
- `update` *{Object}* Операции обновления к отфильтрованным документам.

Обновляет документы в коллекции на основе указанного фильтра и инструкций по обновлению. Возвращает количество обновленных документов.
**Возвращает**: `Promise {Object}`
### dbmgr.replaceOne()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии для фильтрации документов.
- `replacement` *{Object}* Документ для замены.
- `options` *{Object}* Дополнительные опции.

Заменяет первый найденный документ в коллекции.
**Возвращает**: `Promise {Object}`
### dbmgr.replace()
Алиас для [dbmgr.replaceOne()](#dbmgrreplaceone)
### dbmgr.insertOne()
- `collectionName` *{String}* Имя коллекции.
- `document` *{Object}* Документ для вставки.

Вставляет новый документ в коллекцию.
**Возвращает**: `Promise {Object}`
### dbmgr.insertMany()
- `collectionName` *{String}* Имя коллекции.
- `documents` {Array<*Object*>} Документ для вставки.

Вставляет несколько документов в коллекцию.
**Возвращает**: `Promise {Object}`
### dbmgr.insert()
Алиас для [dbmgr.insertOne()](#dbmgrinsertone)
### dbmgr.deleteOne()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии для фильтрации документов.

Удаляет первый найденный документ из коллекции на основе указанного фильтра. Возвращает количество удаленных документов.
**Возвращает**: `Promise {Object}`
### dbmgr.deleteMany()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии для фильтрации документов.

Удаляет документы из коллекции на основе указанного фильтра. Возвращает количество удаленных документов.
**Возвращает**: `Promise {Object}`

### dbmgr.elemsCount()
- `collectionName` *{String}* Имя коллекции.
- `filter` *{Object}* Критерии для фильтрации документов.

Подсчитывает документы в коллекции на основе указанного фильтра.
**Возвращает**: `Promise {Number}`
### dbmgr.countDocuments()
Алиас для [dbmgr.elemsCount()](#dbmgrelemscount)
### dbmgr.count()
Алиас для [dbmgr.elemsCount()](#dbmgrelemscount)
### dbmgr.stats()
- `collectionName` *{String}* Имя коллекции.

Возвращает статистику для указанной коллекции. Если `collectionName` не указан, вернет статистику для всей базы.
**Возвращает**: `Promise {Object}`
