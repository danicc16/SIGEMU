SET search_path TO sigemu,public;
INSERT INTO roles(nombre,descripcion) VALUES('ADMINISTRADOR','Control total'),('RECTOR','Consulta'),('SECRETARIA','Gestión académica'),('TESORERIA','Finanzas'),('ESTUDIANTE','Autoconsulta');
INSERT INTO programas(codigo,nombre,nivel,duracion_semestres) VALUES('ING-SIS','Ingeniería de Sistemas','PROFESIONAL',10),('ADM-EMP','Administración de Empresas','PROFESIONAL',10),('CON-PUB','Contaduría Pública','PROFESIONAL',10);
INSERT INTO periodos_academicos(nombre,fecha_inicio,fecha_fin,estado) VALUES('2026-2','2026-07-15','2026-12-15','ABIERTO');
INSERT INTO conceptos_cobro(codigo,nombre,valor) VALUES('MAT001','Derechos de matrícula',3500000),('SEG001','Seguro estudiantil',120000);
DO $$ BEGIN FOR i IN 1..30 LOOP INSERT INTO estudiantes(codigo_estudiante,tipo_documento,numero_documento,nombres,apellidos,correo) VALUES('EST'||lpad(i::text,4,'0'),'CC','1010'||lpad(i::text,5,'0'),'Estudiante '||i,'Apellido '||i,'est'||i||'@correo.com'); END LOOP; END $$;
