// Минимальный драйвер MySQL/MariaDB для dbmgr
const net = require('net'); const tls = require('tls'); const crypto = require('crypto'); let sqltool = require("../lib/sql-mql.js");

let engine = { _rawBuf: Buffer.alloc(0), protocolVersion: 0, dbStr: "",
	
    connect(){ this._promisesQueue = []; this._authState=0; let connection = this.connection; let mgr = this;
        return new Promise(function(resolve, reject){ if(mgr.socket && !mgr.socket.destroyed){ return false; }
            mgr.socket = net.createConnection({ host: connection.host, port: connection.port || 3306 });
            
            mgr.socket.once("connect", function(){ mgr.socket.data = {}; mgr.socket.on("data", (data) => mgr._onDataSock(data, resolve, reject)); });
            mgr.socket.on('error', (error) => { mgr.connected = false; if (mgr.socket) mgr.socket.destroy(); reject(error); });
            mgr.socket.on('close', () => { mgr.connected = false; });
        });
    },
    
    async close(){ // Отправка COM_QUIT (0x01) перед закрытием
        let quitPacket = Buffer.from([1, 0, 0, 0, 1]); this.socket.write(quitPacket); this.socket.destroy(); return true; },

    // ====== Реализация интерфейса dbmgr (Коллекции -> Таблицы) ======
    
    async listDatabases(){ let rows = await this._execSQL("SHOW DATABASES"); return rows.map(r => Object.values(r)[0]); },
    async listCollections(){ let rows = await this._execSQL("SHOW TABLES"); return rows.map(r => Object.values(r)[0]); },

    async createCollection(collectionName, opts={}){ let schema = opts.schema;
        // Минимальное создание таблицы. Т.к. интерфейс документо-ориентированный,
        // эмулируем MongoDB, создавая таблицу с полем id (_id) и JSON blob, либо плоскую структуру.
        // Для универсальности создаем структуру: _id (VARCHAR) и doc (JSON/TEXT)
		let query = `CREATE TABLE IF NOT EXISTS \`${collectionName}\` (
            \`id\` INT NOT NULL AUTO_INCREMENT,
            \`txt\` TEXT,
            PRIMARY KEY (\`id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`; //VARCHAR(255)?
        return await this._execSQL(query); },

    async dropCollection(collectionName, opts={}){ await this._execSQL(`DROP TABLE IF EXISTS \`${collectionName}\``); return true; },

    // ====== CRUD Эмуляция MongoDB поверх SQL ======

    async find(collectionName, filter={}, options={}){ return await this._execSQL(sqltool.MQL_to_SQL("find", collectionName, filter, options)); },

    async findOne(collectionName, filter={}, options={}){ options.limit=1; let resp = await this.find(collectionName, filter, options); 
		return resp.length >= 1 ?resp[0]:null; },

    insert(collectionName, document, options={}){ return this._insertDocuments(collectionName, [document], options); },
    insertMany(collectionName, documents, options={}){ return this._insertDocuments(collectionName, documents, options); },
    insertOne(collectionName, document, options={}){ return this._insertDocuments(collectionName, [document], options); },
    
    async _insertDocuments(collectionName, documents, options={}){ let insertedIds = []; let affected = 0;

        for(let doc of documents){ let id = doc.id || this._assignID(collectionName); doc.id=id; insertedIds.push(id);
            let jsonStr = JSON.stringify(doc);
            let query = `INSERT INTO \`${collectionName}\` (\`_id\`, \`document\`) VALUES ('${this._escape(id)}', '${this._escape(jsonStr)}')`;
            
            let res = await this._execSQL(query);
            if (res && res.affectedRows) affected += res.affectedRows;
        }
        return { inserted: affected, insertedIds, ok: true };
    },

    async updateOne(collectionName, filter, update, options={}){
        if ("id" in filter) { filter._id = filter.id; delete filter.id; }
        if (!options.upsert) { options.upsert = false; }

        // Базовый разбор атомарного $set оператора из uData (как в dbmgr.js)
        let docToUpdate = {};
        if(update.$set){ docToUpdate = update.$set; }else{ docToUpdate = update; }

        // В рамках эмуляции JSON-хранилища: сначала ищем документ
        let existing = await this.findOne(collectionName, filter);
        if (existing) {
            let id = existing.id;
            let merged = Object.assign({}, existing, docToUpdate);
            delete merged.id; delete merged._id;

            let query = `UPDATE \`${collectionName}\` SET \`document\` = '${this._escape(JSON.stringify(merged))}' WHERE \`_id\` = '${this._escape(id)}'`;
            let res = await this._execSQL(query);
            return { ok: true, matched: 1, modified: res.affectedRows };
        } else if (options.upsert) {
            let targetId = filter._id || this._assignID(collectionName);
            docToUpdate.id = targetId;
            return this.insertOne(collectionName, docToUpdate);
        }
        return { ok: false, matched: 0, modified: 0 };
    },

    updateMany(collectionName, filter, update, options={}) { return this.updateOne(collectionName, filter, update, options); },
    replace(collectionName, filter={}, replacement={}, options={}){ return this.updateOne(collectionName, filter, replacement, options); },
    replaceOne(collectionName, filter={}, replacement={}, options={}){ return this.updateOne(collectionName, filter, replacement, options); },

    async deleteOne(collectionName, filter={}){
        let query = `DELETE FROM \`${collectionName}\` WHERE \`_id\` = '${this._escape(filter._id)}' LIMIT 1`;
        let res = await this._execSQL(query); return { ok: true, deleted: res.affectedRows }; },
    
    async deleteMany(collectionName, filter={}){
        let query = `DELETE FROM \`${collectionName}\` WHERE \`_id\` = '${this._escape(filter._id)}'`;
        let res = await this._execSQL(query); return { ok: true, deleted: res.affectedRows }; },

    async elemsCount(collectionName, filter={}){
        let query = `SELECT COUNT(*) as cnt FROM \`${collectionName}\``;
		let where = sqltool.MQL_filter(filter); if(where){ query += " WHERE "+where; }
        let res = await this._execSQL(query);return res[0]?parseInt(res[0].cnt):0; },

    users: {
        async list() { return []; },
        async create(user, pwd) { return {}; }
    },
	sql: _execSQL, _execSQL, _onDataSock, _handshakePacketSplit, _sockPacketSplit, _STARTTLS, _handleHandshake, _onSQLPacket,
};

//prepare()? //Prepared Statements //COM_STMT_PREPARE (0x16)
//execute()? //COM_STMT_EXECUTE (0x17)

// ================== MySQL Client/Server Protocol ==================
// Клиент                              Сервер
// | <------- Protocol::HandshakeV10 - |  (Сервер шлет версию, ID потока и соль)
// | -------- HandshakeResponse41 ---> |  (Клиент шлет логин, хэш пароля, аттрибуты)
// | <------- OK_Packet / ERR_Packet - |  (Результат авторизации)

// MySQL Protocol Packet
// | Packet Len  | int<3>
// | Sequence ID | int<1>
// | Payload     |

function _onDataSock(data, resolve, reject){ if(this._authState <= 1){ this._handshakePacketSplit(data, resolve, reject); return; } this._sockPacketSplit(data); }

function _handshakePacketSplit(chunk, resolve, reject){ this._rawBuf = Buffer.concat([this._rawBuf, chunk]);
	while(this._rawBuf.length >= 4){ 
		let length = this._rawBuf.readUIntLE(0, 3); if(this._rawBuf.length < 4+length) break;
		let seqId = this._rawBuf.readUInt8(3);

		let packet = this._rawBuf.slice(4, 4+length); this._rawBuf = this._rawBuf.slice(4+length);
		this._handleHandshake(packet, seqId, resolve, reject); } }

function _sockPacketSplit(chunk){ this._rawBuf = Buffer.concat([this._rawBuf, chunk]);
	while(this._rawBuf.length >= 4){ 
		let length = this._rawBuf.readUIntLE(0, 3); if(this._rawBuf.length < 4+length) break;
		let seqId = this._rawBuf.readUInt8(3);

		let packet = this._rawBuf.slice(4, 4+length); this._rawBuf = this._rawBuf.slice(4+length);
		this._onSQLPacket(packet, seqId); } }
	
function _readLengthEncodedInt(buf, st = { offset: 0 }){ let fstByte = buf[st.offset];
	if(fstByte<0xfb){ st.offset += 1; return fstByte; }
	if(fstByte === 0xfc){ let value = buf.readUInt16LE(st.offset + 1); st.offset += 3; return value; }
	if(fstByte === 0xfd){ let value = buf.readUIntLE(st.offset + 1, 3); st.offset += 4; return value; }
	if(fstByte === 0xfe) { // Читаем 64-битное целое число
		let value = Number(buf.readBigUInt64LE(st.offset + 1)); st.offset += 9; return value; }
	st.offset+=1; return null; } // 0xFB означает NULL в MySQL протоколе

function packetParse(packet){ let ptype=packet[0]; let offset=1;
	switch(ptype){
		case 0x00: { let st={offset}, affectedRows = _readLengthEncodedInt(packet, st);
			let lastInsertId = _readLengthEncodedInt(packet, st); offset=st.offset; // 2. Читаем ID последней вставки (Last Insert ID / Auto-Increment)
			let serverStatus = packet.readUInt16LE(offset); offset += 2;
			let warnings = packet.readUInt16LE(offset);
			// Поля вроде "info" (текстовая строка в конце пакета) опускаем, 
			// так как они редко нужны для программной логики CRUD.
			return { ok: true, affectedRows, lastInsertId, serverStatus, warnings, }; //return { affectedRows, lastInsertId, ok: true };
		}
		case 0xFF: { let code = packet.readUInt16LE(offset); offset += 2;
			let SQLState = "HY000"; // Дефолтное состояние общей ошибки
			if(packet[offset] === 0x23){ offset += 1; // Проверяем наличие маркера SQLState (символ '#', код 0x23), Пропускаем '#'
				SQLState = packet.slice(offset, offset + 5).toString("ascii"); offset += 5; }
			return { ok: false, code, SQLState, msg: packet.slice(offset).toString("utf8"), }; }
		default: return { ok: false, packetType: ptype, msg: "Unsupported packet type", }
	}
}

function _STARTTLS(resolve, reject){ let mgr = this; let connection = this.connection;
	console.log("Инициируем переключение на TLS (STARTTLS)...");
	mgr.socket.removeAllListeners('data'); mgr.socket.removeAllListeners('error'); mgr._rawBuf = Buffer.alloc(0);
	
	let secureSocket = tls.connect({ socket: mgr.socket, host: connection.host, port: connection.port || 3306, 
		rejectUnauthorized: !connection.tlsAllowInvalidCertificates });
	
	secureSocket.once('secureConnect', () => { console.log("Успешное TLS подключение к MySQL/MariaDB");
		try { console.log(secureSocket.getCipher()); } catch(err) {}
		mgr.socket = secureSocket; mgr.socket.on("data", (data) => mgr._onDataSock(data, resolve, reject)); });
	
	secureSocket.on('error', (err) => { mgr.connected = false; reject(err); }); }

function _handleHandshake(packet, seqId, resolve, reject){ const mgr = this; let offset = 0; 
	if(mgr._authState==0&&!mgr._scramble){ mgr.protocolVersion = packet.readUInt8(offset); offset += 1;
		let strEnd = packet.indexOf(0x00, offset); mgr.dbStr = packet.slice(offset, strEnd).toString(); offset = strEnd+1;
		let threadId = packet.readUInt32LE(offset); offset += 4;
		
		let authPluginDataPart1 = packet.slice(offset, offset + 8); offset += 8; // string[8] auth-plugin-data-part-1
        offset += 1; // int<1> filler (0x00)
		let serverCapabilitiesLower = packet.readUInt16LE(offset); offset += 2; // int<2> capability_flags_1 (Нижние 2 байта)
		let serverLanguage = packet.readUInt8(offset); offset += 1; // int<1> character_set
		let serverStatus = packet.readUInt16LE(offset); offset += 2; // int<2> status_flags
		let serverCapabilitiesUpper = packet.readUInt16LE(offset); offset += 2; // int<2> capability_flags_2 (Верхние 2 байта)
		let serverCapabilities = (serverCapabilitiesUpper << 16) | serverCapabilitiesLower; // Собираем полные 32-битные флаги возможностей сервера

		// Проверяем флаг CLIENT_PLUGIN_AUTH (0x00080000) для чтения длины соли
		const CLIENT_PLUGIN_AUTH = 0x00080000; let authPluginDataLen = 0;
		if(serverCapabilities & CLIENT_PLUGIN_AUTH){ authPluginDataLen = packet.readUInt8(offset); } offset += 1;
		offset += 10; // string[10] reserved (Все нули)

		// Вычисляем длину второй части соли по формуле из доки: MAX(13, length of auth-plugin-data - 8)
		// Обычно для mysql_native_password общая длина соли 20 байт, то есть вторая часть — 12 байт.
		let scramble2Len = Math.max(13, authPluginDataLen - 8);
		
		// На практике MySQL/MariaDB завершают вторую часть соли нулевым байтом, 
		// поэтому для хэширования нам нужны только первые 12 байт из этой части.
		let authPluginDataPart2 = packet.slice(offset, offset + scramble2Len); offset += scramble2Len;

		// Склеиваем соль (первые 8 байт + 12 байт из второй части, итого 20 байт)
		mgr._scramble = Buffer.concat([authPluginDataPart1, authPluginDataPart2.slice(0, 12)]);
		
		// --- STARTTLS ---
		console.log("[#DEBUG][_handleHandshake] mgr.socket.encrypted", mgr.socket.encrypted);
		console.log("[#DEBUG][_handleHandshake] mgr.connection.tls", mgr.connection.tls);
		if(mgr.connection.tls && !mgr.socket.encrypted){ const CLIENT_SSL = 0x00000800; let TLS_SUP = serverCapabilities & CLIENT_SSL;
			if(!TLS_SUP){ reject("Server not supported TLS extension"); return; }
			let sslPacket = Buffer.alloc(32); // 1. Формируем пакет SSLRequest (первые 32 байта от HandshakeResponse41)
			let clientCapabilities = 0x00000001 | 0x00000004 | 0x00000200 | 0x00002000 | 0x00008000 | 0x00000008 | 0x00080000 | CLIENT_SSL;
			
			sslPacket.writeUInt32LE(clientCapabilities, 0); // Capabilities с флагом SSL
			sslPacket.writeUInt32LE(16777215, 4);           // Max packet size
			sslPacket[8] = 33;                              // Charset

			let header = Buffer.alloc(4); header.writeUIntLE(sslPacket.length, 0, 3); header[3] = seqId+1;
			mgr.socket.write(Buffer.concat([header, sslPacket])); mgr._STARTTLS(resolve, reject); return; } }
	if(mgr._authState==0&&mgr._scramble){ // ------ Отправка HandshakeResponse41 ------
		let userBuf = Buffer.from(mgr.connection.login, "utf8");
		let dbBuf = Buffer.from(mgr.connection.dbname, "utf8");

		// 1. Хэширование пароля (алгоритм mysql_native_password)
		let passwdBuf = Buffer.alloc(0);
		if(mgr.connection.pass){
			let stage1 = crypto.createHash("sha1").update(String(mgr.connection.pass)).digest();
			let stage2 = crypto.createHash("sha1").update(stage1).digest();
			let stage3 = crypto.createHash('sha1').update(Buffer.concat([mgr._scramble, stage2])).digest();
			passwdBuf = Buffer.alloc(stage1.length); for(let i=0; i<stage1.length; i++){ passwdBuf[i] = stage1[i] ^ stage3[i]; } }

		let payloadLength = 32 + (userBuf.length+1) + (1+passwdBuf.length); if(mgr.connection.dbname){ payloadLength += dbBuf.length+1; }
		// Если включен плагин авторизации (например, mysql_native_password на конце)
		let pluginBuf = Buffer.from("mysql_native_password", "ascii"); payloadLength+=(pluginBuf.length+1);
		packet = Buffer.alloc(payloadLength); offset = 0;

		// 3. Запись Capability Flags (Клиентские флаги возможностей)
		// Включаем фланги: LONG_PASSWORD, LONG_FLAG, PROTOCOL_41, TRANSACTIONS, SECURE_CONNECTION, PLUGIN_AUTH
		let clientCapabilities = 0x00000001 | 0x00000004 | 0x00000200 | 0x00002000 | 0x00008000 | 0x00080000;
		if(mgr.connection.dbname){ clientCapabilities |= 0x00000008; } // Добавляем CONNECT_WITH_DB
		
		packet.writeUInt32LE(clientCapabilities, offset); offset += 4;

		packet.writeUInt32LE(16777215, offset); offset += 4; // 4. Max Packet Size (Максимальный размер пакета, укажем 16МБ)
		packet[offset] = 33; offset += 1; // 5. Character Set (Кодировка: 33 — utf8_general_ci или 45 — utf8mb4_general_ci)
		offset += 23; // 6. Зарезервировано (Filler) — 23 байта нулей

		// 7. Запись Имени Пользователя (строка с завершающим 0x00)
		userBuf.copy(packet, offset); offset += userBuf.length; packet[offset] = 0x00; offset += 1;
		// 8. Запись Пароля (Сначала 1 байт длины хэша, затем сам хэш)
		packet[offset] = passwdBuf.length; offset+=1; if(passwdBuf.length>0){ passwdBuf.copy(packet, offset); offset += passwdBuf.length; }
		// 9. Запись Имени Базы Данных (строка с завершающим 0x00)
		if(mgr.connection.dbname){ dbBuf.copy(packet, offset); offset += dbBuf.length; packet[offset] = 0x00; offset += 1; }
		// 10. Запись Имени Плагина Авторизации (строка с завершающим 0x00)
		pluginBuf.copy(packet, offset); offset += pluginBuf.length; packet[offset] = 0x00; offset += 1;
		// 11. Формируем стандартный заголовок пакета MySQL (3 байта длины + Sequence ID)
		let header = Buffer.alloc(4); header.writeUIntLE(payloadLength, 0, 3); header[3] = seqId+1;

		let fullPacket = Buffer.concat([header, packet]); // Склеиваем заголовок и тело запроса воедино
		//console.log("[#DEBUG][Send Auth Packet]:", fullPacket.toString('hex')); // Выводим отладочный лог отправляемого пакета в HEX
		mgr._authState=1; mgr.socket.write(fullPacket); delete mgr._scramble;
	}else{
		if(packet[0] === 0x00){ mgr._authState = 2; mgr.connected = true; resolve(true); return; }
		else if(packet[0] === 0xFF){ let err = packetParse(packet); mgr.connected = false; mgr.socket.destroy();
			reject(`[MySQL Auth Error ${err.code}] ${err.msg}`); return; } }
}

function _onSQLPacket(packet, seqId){ const mgr = this; //console.log("[#DEBUG][MySQL Packet]");

	// Если есть активные запросы в очереди ожидания
	if(mgr._promisesQueue.length > 0){ let currentTask = mgr._promisesQueue[0];
		if(packet[0] === 0xFF){ let err = packetParse(packet); currentTask.reject(`[MySQL Error ${err.code}] ${err.msg}`); 
			mgr._promisesQueue.shift(); return; } 
		currentTask.packets.push(packet); // Накопление пакетов для текущей команды

		// Определение завершения передачи Resultset:
		// В текстовом протоколе MySQL возвращает: 
		// [Кол-во полей] -> [Описания полей...] -> [OK/EOF] -> [Строки данных...] -> [OK/EOF]
		if(currentTask.type === "query"){
			if(packet[0] === 0xFE && packet.length<9){ currentTask.eofCount++; // EOF Packet
				if(currentTask.eofCount === 2 || currentTask.fieldCount === 0){
					let rows = parseResultSet(currentTask.packets); currentTask.resolve(rows); mgr._promisesQueue.shift(); }
			}else if(currentTask.packets.length === 1){
				currentTask.fieldCount = packet[0];  // Первый пакет ответа на запрос содержит количество полей (Length Coded Integer)
				if(currentTask.fieldCount === 0){ // Это OK Packet (INSERT/UPDATE/DELETE)
					let res = packetParse(packet); currentTask.resolve(res); mgr._promisesQueue.shift(); return res; } }
		}
	}
}

function _execSQL(sqlStr){ let mgr = this; //if(mgr._currTask!=null) await mgr._currTask;
	let task = new Promise((resolve, reject) => { const payload = Buffer.alloc(1+Buffer.byteLength(sqlStr, "utf8"));
		payload.write(sqlStr, 1, "utf8"); payload[0]=0x03; // COM_QUERY команда (0x03)

		let header = Buffer.alloc(4); header.writeUIntLE(payload.length, 0, 3); header[3]=0;
		mgr._promisesQueue.push({ type: "query", resolve, reject, packets: [], fieldCount: -1, eofCount: 0 });
		mgr.socket.write(Buffer.concat([header, payload])); }); return task; }
			
function parseResultSet(packets){ let fieldCount = packets[0][0]; let fields=[], types=[], rows = [], st={offset:0};
	// Извлекаем имена колонок
	for(let i = 1; i <= fieldCount; i++){ let p = packets[i]; st.offset=0;
		// Все строки в Column Definition — это Length-Encoded Strings. Читаем и пропускаем:
		let catalogLen  = _readLengthEncodedInt(p, st); st.offset += catalogLen; // catalog ("def")
		let dbLen       = _readLengthEncodedInt(p, st); st.offset += dbLen;      // database
		let tableLen    = _readLengthEncodedInt(p, st); st.offset += tableLen;   // table
		let orgTableLen = _readLengthEncodedInt(p, st); st.offset += orgTableLen;// org_table
		
		let nameLen = _readLengthEncodedInt(p, st); // Читаем имя колонки (алиас / name)
		let name = p.slice(st.offset, st.offset + nameLen).toString("utf8"); fields.push(name); st.offset += nameLen;
		let orgNameLen = _readLengthEncodedInt(p, st); st.offset += orgNameLen; // org_name skip
		st.offset += 1 + 2 + 4; // Пропускаем: filler (1) + charset (2) + length (4)
		types.push(p[st.offset]); } // Теперь st.offset указывает точно на байт типа поля
	
	// Строки начинаются после первого EOF пакета (индекс fieldCount + 1)
	let startRowIndex = fieldCount+2;
	for(let i = startRowIndex; i < packets.length; i++){ let p = packets[i]; if(p[0] === 0xfe && p.length < 9) break; // Финальный EOF пакет
		let row = {}; let offset = 0;
		for(let f = 0; f < fields.length; f++){
			if(p[offset] === 0xFB){ row[fields[f]] = null; offset += 1; }
			else{ st.offset=offset; let len = _readLengthEncodedInt(p, st); offset=st.offset; //let len = p[offset]; offset += 1; // Упрощенное чтение длины строки
				let valStr = p.slice(offset, offset + len).toString("utf8");
				switch(types[f]){
					case 0x01: case 0x02: case 0x03: // TINYINT, SMALLINT, INT
					case 0x08: row[fields[f]] = Number(valStr); break; // BIGINT
					case 0x04: case 0x05: row[fields[f]] = parseFloat(valStr); break; // FLOAT, DOUBLE
					case 0x07: case 0x0a: case 0x0c: row[fields[f]] = new Date(valStr); break; // TIMESTAMP(32 bit), DATE(32 bit), DATETIME(64 bit)
					
					default: row[fields[f]] = valStr; } offset += len; // Для VARCHAR, TEXT и прочего оставляем как есть — строкой
			} } rows.push(row); } return rows; }

function _escape(str){
	return String(str).replace(/[\0\x08\x09\x1a\n\r"'\\\%]/g, function (char) {
		switch(char){
			case "\0": return "\\0";
			case "\x08": return "\\b";
			case "\x09": return "\\t";
			case "\x1a": return "\\z";
			case "\n": return "\\n";
			case "\r": return "\\r";
			case "\"": case "'": case "\\": case "%": return "\\"+char; 
			default: return char;
		}
	});
}

module.exports = engine;