function SQL_to_MQL(sql=""){ const tokens = sql.split(/\s+/); let mql = { cName: "", cmd: "", filter: {}, opts: {} };
    
    const uTokens = tokens.map(t => t.toUpperCase()); let conds="";
    if(uTokens[0] === "SELECT"){ mql.cmd = "find";
        let fromPos = uTokens.indexOf("FROM"); if(fromPos!==-1&&fromPos<2){ fromPos = uTokens.indexOf("FROM", fromPos+1); }
		if(fromPos===-1) throw "SQL request not have FROM command"; mql.cName = tokens[fromPos+1]; let optsPos=fromPos+2;
		let wherePos = uTokens.indexOf("WHERE", fromPos+2); if(wherePos!==-1){ optsPos=wherePos+2; }
		let sortPos = uTokens.indexOf("ORDER", optsPos); if(sortPos!==-1&&uTokens[sortPos+1]!=="BY") sortPos=-1; //ORDER BY
		if(sortPos!==-1){ mql.opts.sort={}; }
		const limitPos = uTokens.indexOf("LIMIT", optsPos); if(limitPos!==-1){ mql.opts.limit=Number(tokens[limitPos+1]); }
		const offsetPos = uTokens.indexOf("OFFSET", optsPos); if(offsetPos!==-1){ mql.opts.skip=Number(tokens[offsetPos+1]); }
		
		const opsPosArr = [sortPos, limitPos, offsetPos].filter(p => p !== -1); //Находим все положительные числа
		optsPos = opsPosArr.length>0?Math.min(...opsPosArr):tokens.length;
		if(wherePos!==-1){ conds = tokens.slice(wherePos+1, optsPos).join(" "); mql.filter = SQLCondsToFilter(conds); }
		if(tokens[1]!=="*"){ const fields=tokens.slice(1, fromPos); mql.opts.fields={}; for(let field of fields) mql.opts.fields[field]=1; }
	}
    
	console.log(" SQL_to_MQL tokens:", tokens); console.log(" SQL_to_MQL conds:", conds); console.log(" SQL_to_MQL mql:", mql);
    return mql;
}

//SQL_to_MQL("SELECT balance FROM users WHERE balance >= 10");

const opsMap = { ">": "$gt", "<": "$lt", ">=": "$gte", "<=": "$lte", "!=": "$ne", "=": "$eq", "like": "$regex" };

function SQLCondsToFilter(condsStr=""){ let filters = []; let orGroups = condsStr.split(/\s+OR\s+/i); //Разбиваем по группам OR
	for(let group of orGroups){ let parts = group.split(/\s+AND\s+/i); //Разбиваем по пробелам, чтобы найти AND, но сохраняем возможность склеенных операторов
		let filter={}; for(let part of parts){ let found = false; 
			const sortedOps = Object.keys(opsMap).sort((a, b) => b.length - a.length); // Важно: сначала проверяем длинные (>=), потом короткие (>)

			for(let op of sortedOps){ let opIdx = part.indexOf(op); if(opIdx === -1) continue;
				let field = part.substring(0, opIdx).trim();
				let value = part.substring(opIdx + op.length).trim();
				
				let finalVal = isNaN(value) ? value.replace(/['"]/g, '') : Number(value);
				if(op === "like"){ finalVal = finalVal.replace(/%/g, '.*'); } // Специальная логика для LIKE (SQL % превращаем в Regex .*)
				
				let cond = { [opsMap[op]]: finalVal };
				if(filter[field]!=null){ Object.assign(filter[field], cond); }else{ filter[field] = cond; } found = true; break;
			}
		} filters.push(filter); } //console.log(" SQLCondsToFilter filters:", filters);
    if(filters.length === 1){ return filters[0]; }else{ return { $or: filters }; } }

function MQL_to_SQL(cmd="", cName="", filter={}, opts={}, doc={}){
	switch(cmd){
		// --- CRUD ---
		case "find": return find_to_SQL(cName, filter, opts);
		//case "insert": return find_to_SQL(cName, filter, opts);
		//case "insertMany": return find_to_SQL(cName, filter, opts);
		//case "update": return find_to_SQL(cName, filter, update);
		//case "updateMany": return find_to_SQL(cName, filter, update);
		//case "replace": return find_to_SQL(cName, filter, update);
		//case "replaceOne": return find_to_SQL(cName, filter, update);
		//case "delete": return find_to_SQL(cName, filter);
		//case "deleteMany": return find_to_SQL(cName, filter);
		// ---  ---
		default: return "";
	}
}

function escapeSQL(str){
    return String(str).replace(/[\0\x08\x09\x1a\n\r"'\\\%]/g, char => {
        switch (char) {
            case "\0": return "\\0";
            case "\x08": return "\\b";
            case "\x09": return "\\t";
            case "\x1a": return "\\z";
            case "\n": return "\\n";
            case "\r": return "\\r";
            default: return "\\"+char;
        }
    });
}

const mqlOpsMap = { "$gt": ">", "$lt": "<", "$gte": ">=", "$lte": "<=", "$ne": "!=", "$eq": "=", "$regex": "LIKE" };

function MQL_filter(filter = {}){
    if(!filter || Object.keys(filter).length === 0) return ""; let clauses = [];

    for(let key in filter){ let val = filter[key];
        // Обработка логического оператора $OR
        if (key === "$or" && Array.isArray(val)){
            let orClauses = val.map(f => MQL_filter(f)).filter(Boolean);
            if(orClauses.length > 0) clauses.push("(" + orClauses.join(" OR ") + ")"); continue; }
        if(key === "$and" && Array.isArray(val)){
            let andClauses = val.map(f => MQL_filter(f)).filter(Boolean);
            if (andClauses.length > 0) clauses.push("(" + andClauses.join(" AND ") + ")"); continue; }

        sqlField = `\`${key}\``;

        // Если значение — это объект с оператором (например, { $gte: 10 })
        if (val && typeof val === "object" && !Array.isArray(val)){
            for (let op in val) {
                if (mqlOpsMap[op]) {
                    let rawVal = val[op];
                    let sqlVal = typeof rawVal === "string" ? `'${escapeSQL(rawVal)}'` : rawVal;
                    
                    if(op === "$regex"){ sqlVal = `'${escapeSQL(rawVal.replace(/\.\*/g, '%'))}'`; } // Специфика для регулярок / LIKE
                    clauses.push(`${sqlField} ${mqlOpsMap[op]} ${sqlVal}`);
                }
            }
        }else{ // Обычное равенство { balance: 10 } или { name: "Ivan" }
            let sqlVal = typeof val === "string" ? `'${escapeSQL(val)}'` : val; clauses.push(`${sqlField} = ${sqlVal}`); }
    }
    return clauses.join(" AND ");
}

function find_to_SQL(cName, filter = {}, options = {}){
    // По умолчанию вытягиваем всё (или только document для твоей NoSQL-эмуляции)
    // Если в mysql.js ты парсишь r.document, то SELECT должен запрашивать `_id` и `document`
    let selectFields = "*";

    // Если нужна кастомная проекция (плоская таблица)
    if(options.fields && Object.keys(options.fields).length > 0){ selectFields = Object.keys(options.fields).map(f => `\`${f}\``).join(","); }
    let query = `SELECT ${selectFields} FROM \`${cName}\``;
    let where = MQL_filter(filter); if(where){ query += " WHERE "+where; } // Добавляем WHERE блок

    if(options.sort && Object.keys(options.sort).length > 0){ // Добавляем ORDER BY (Сортировку)
        let sortClauses = Object.keys(options.sort).map(field => { let dir = options.sort[field] === -1?"DESC":"ASC"; return `\`${field}\` ${dir}`; });
        query += ` ORDER BY ${sortClauses.join(", ")}`; }
    if(options.limit !== undefined){ query += " LIMIT "+options.limit; }
    if(options.skip !== undefined){ query += " OFFSET "+options.skip; } return query; }

module.exports = { SQL_to_MQL, MQL_to_SQL, SQLCondsToFilter, MQL_filter, };

//Order By: SELECT, FROM, WHERE, ORDER BY, LIMIT, OFFSET

//SELECT <fields> FROM <table>;
//SELECT * FROM users;
//SELECT <fields> FROM <table> WHERE <filter>;
//SELECT balance FROM users WHERE balance>=10
//UPDATE <table> SET <field> = <value>, <field2> = <value2> WHERE <filter>;
//UPDATE users SET column1 = value1, column2 = value2 WHERE <filter>;
//DELETE FROM <table> WHERE <filter>;

//CREATE TABLE <table> (column1 datatype, column2 datatype, ...);
//DROP TABLE table_name;
