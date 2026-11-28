from datetime import datetime,timedelta,timezone
import os
from typing import Optional
from fastapi import FastAPI,Depends,HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer,OAuth2PasswordRequestForm
from jose import jwt,JWTError
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine,text
from sqlalchemy.orm import sessionmaker,Session
URL=os.getenv("DATABASE_URL","postgresql+psycopg2://postgres:postgres@localhost:5432/sigemu")
SECRET=os.getenv("JWT_SECRET_KEY","dev")
engine=create_engine(URL,pool_pre_ping=True); SessionLocal=sessionmaker(bind=engine)
pwd=CryptContext(schemes=["bcrypt"],deprecated="auto"); oauth=OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
app=FastAPI(title="SIGEMU API",version="1.0.0")
app.add_middleware(CORSMiddleware,allow_origins=["http://localhost:5173"],allow_methods=["*"],allow_headers=["*"])
def db():
 s=SessionLocal()
 try: yield s
 finally: s.close()
def user(token:str=Depends(oauth),s:Session=Depends(db)):
 try: uid=int(jwt.decode(token,SECRET,algorithms=["HS256"])["sub"])
 except (JWTError,KeyError,ValueError): raise HTTPException(401,"Token inválido")
 r=s.execute(text("SELECT id,username FROM sigemu.usuarios WHERE id=:i AND activo=true"),{"i":uid}).mappings().first()
 if not r: raise HTTPException(401,"Usuario inválido")
 return dict(r)
class Student(BaseModel):
    tipo_documento: str = "CC"
    numero_documento: str
    nombres: str
    apellidos: str
    correo: Optional[EmailStr] = None


class ProgramaCreate(BaseModel):
    codigo: str
    nombre: str
    nivel: str
    duracion_semestres: int


class PeriodoCreate(BaseModel):
    nombre: str
    fecha_inicio: str
    fecha_fin: str
    estado: str = "ABIERTO"


class MatriculaCreate(BaseModel):
    estudiante_id: int = Field(gt=0)
    programa_id: int = Field(gt=0)
    periodo_id: int = Field(gt=0)
    valor_base: float = Field(gt=0)
    descuento: float = Field(default=0, ge=0)
@app.on_event("startup")
def boot():
 with engine.begin() as c:
  if not c.execute(text("SELECT id FROM sigemu.usuarios WHERE username='admin'" )).first():
   uid=c.execute(text("INSERT INTO sigemu.usuarios(username,email,password_hash) VALUES('admin','admin@sigemu.local',:h) RETURNING id"),{"h":pwd.hash("Admin123*")}).scalar_one()
   rid=c.execute(text("SELECT id FROM sigemu.roles WHERE nombre='ADMINISTRADOR'" )).scalar_one()
   c.execute(text("INSERT INTO sigemu.usuario_roles VALUES(:u,:r)"),{"u":uid,"r":rid})
@app.get("/api/v1/health")
def health(): return {"status":"ok"}
@app.post("/api/v1/auth/login")
def login(f:OAuth2PasswordRequestForm=Depends(),s:Session=Depends(db)):
 u=s.execute(text("SELECT * FROM sigemu.usuarios WHERE username=:u AND activo=true"),{"u":f.username}).mappings().first()
 if not u or not pwd.verify(f.password,u["password_hash"]): raise HTTPException(401,"Credenciales inválidas")
 t=jwt.encode({"sub":str(u["id"]),"exp":datetime.now(timezone.utc)+timedelta(hours=2)},SECRET,algorithm="HS256")
 return {"access_token":t,"token_type":"bearer"}
@app.get("/api/v1/dashboard")
def dashboard(s:Session=Depends(db),u=Depends(user)):
 return dict(s.execute(text("SELECT (SELECT count(*) FROM sigemu.estudiantes WHERE fecha_eliminacion IS NULL) estudiantes,(SELECT count(*) FROM sigemu.matriculas) matriculas,(SELECT coalesce(sum(valor_pagado),0) FROM sigemu.pagos) recaudo,(SELECT coalesce(sum(saldo),0) FROM sigemu.obligaciones) cartera")).mappings().one())
@app.get("/api/v1/estudiantes")
def students(s:Session=Depends(db),u=Depends(user)):
 return [dict(x) for x in s.execute(text("SELECT * FROM sigemu.estudiantes WHERE fecha_eliminacion IS NULL ORDER BY id")).mappings()]
@app.post("/api/v1/estudiantes",status_code=201)
def add(p:Student,s:Session=Depends(db),u=Depends(user)):
 code="EST"+str(s.execute(text("SELECT coalesce(max(id),0)+1 FROM sigemu.estudiantes")).scalar_one()).zfill(4)
 try:
  r=s.execute(text("INSERT INTO sigemu.estudiantes(codigo_estudiante,tipo_documento,numero_documento,nombres,apellidos,correo) VALUES(:c,:t,:d,:n,:a,:e) RETURNING *"),{"c":code,"t":p.tipo_documento,"d":p.numero_documento,"n":p.nombres,"a":p.apellidos,"e":p.correo}).mappings().one();s.commit();return dict(r)
 except Exception: s.rollback();raise HTTPException(409,"Documento duplicado")
@app.delete("/api/v1/estudiantes/{sid}",status_code=204)
def delete(sid:int,s:Session=Depends(db),u=Depends(user)):
 s.execute(text("UPDATE sigemu.estudiantes SET fecha_eliminacion=now(),estado='INACTIVO' WHERE id=:i"),{"i":sid});s.commit()
@app.get("/api/v1/programas")
def programs(s:Session=Depends(db),u=Depends(user)):
 return [dict(x) for x in s.execute(text("SELECT * FROM sigemu.programas WHERE fecha_eliminacion IS NULL")).mappings()]
class ProgramaCreate(BaseModel):
    codigo: str
    nombre: str
    nivel: str
    duracion_semestres: int


@app.post("/api/v1/programas", status_code=201)
def crear_programa(
    programa: ProgramaCreate,
    session: Session = Depends(db),
    usuario=Depends(user)
):
    programa_existente = session.execute(
        text("""
            SELECT id
            FROM sigemu.programas
            WHERE codigo = :codigo
        """),
        {
            "codigo": programa.codigo
        }
    ).first()

    if programa_existente:
        raise HTTPException(
            status_code=409,
            detail="Ya existe un programa con ese código"
        )

    nuevo_programa = session.execute(
        text("""
            INSERT INTO sigemu.programas
            (
                codigo,
                nombre,
                nivel,
                duracion_semestres,
                activo
            )
            VALUES
            (
                :codigo,
                :nombre,
                :nivel,
                :duracion_semestres,
                TRUE
            )
            RETURNING
                id,
                codigo,
                nombre,
                nivel,
                duracion_semestres,
                activo
        """),
        {
            "codigo": programa.codigo.upper().strip(),
            "nombre": programa.nombre.strip(),
            "nivel": programa.nivel.upper().strip(),
            "duracion_semestres": programa.duracion_semestres
        }
    ).mappings().one()

    session.commit()

    return dict(nuevo_programa)


@app.put("/api/v1/programas/{programa_id}")
def actualizar_programa(
    programa_id: int,
    programa: ProgramaCreate,
    session: Session = Depends(db),
    usuario=Depends(user)
):
    programa_actualizado = session.execute(
        text("""
            UPDATE sigemu.programas
            SET
                codigo = :codigo,
                nombre = :nombre,
                nivel = :nivel,
                duracion_semestres = :duracion_semestres
            WHERE
                id = :programa_id
                AND fecha_eliminacion IS NULL
            RETURNING
                id,
                codigo,
                nombre,
                nivel,
                duracion_semestres,
                activo
        """),
        {
            "programa_id": programa_id,
            "codigo": programa.codigo.upper().strip(),
            "nombre": programa.nombre.strip(),
            "nivel": programa.nivel.upper().strip(),
            "duracion_semestres": programa.duracion_semestres
        }
    ).mappings().first()

    if not programa_actualizado:
        session.rollback()

        raise HTTPException(
            status_code=404,
            detail="Programa no encontrado"
        )

    session.commit()

    return dict(programa_actualizado)


@app.delete(
    "/api/v1/programas/{programa_id}",
    status_code=204
)
def eliminar_programa(
    programa_id: int,
    session: Session = Depends(db),
    usuario=Depends(user)
):
    resultado = session.execute(
        text("""
            UPDATE sigemu.programas
            SET
                fecha_eliminacion = NOW(),
                activo = FALSE
            WHERE
                id = :programa_id
                AND fecha_eliminacion IS NULL
            RETURNING id
        """),
        {
            "programa_id": programa_id
        }
    ).first()

    if not resultado:
        session.rollback()

        raise HTTPException(
            status_code=404,
            detail="Programa no encontrado"
        )

    session.commit()

    return None
@app.get("/api/v1/periodos")
def listar_periodos(
    session: Session = Depends(db),
    usuario=Depends(user)
):
    resultado = session.execute(
        text("""
            SELECT
                id,
                nombre,
                fecha_inicio,
                fecha_fin,
                estado
            FROM sigemu.periodos_academicos
            ORDER BY fecha_inicio DESC
        """)
    ).mappings().all()

    return [dict(periodo) for periodo in resultado]


@app.post("/api/v1/periodos", status_code=201)
def crear_periodo(
    periodo: PeriodoCreate,
    session: Session = Depends(db),
    usuario=Depends(user)
):
    estado = periodo.estado.upper().strip()

    if estado not in {
        "ABIERTO",
        "CERRADO",
        "FINALIZADO"
    }:
        raise HTTPException(
            status_code=422,
            detail=(
                "El estado debe ser ABIERTO, "
                "CERRADO o FINALIZADO"
            )
        )

    if periodo.fecha_fin <= periodo.fecha_inicio:
        raise HTTPException(
            status_code=422,
            detail=(
                "La fecha final debe ser posterior "
                "a la fecha inicial"
            )
        )

    existente = session.execute(
        text("""
            SELECT id
            FROM sigemu.periodos_academicos
            WHERE nombre = :nombre
        """),
        {
            "nombre": periodo.nombre.strip()
        }
    ).first()

    if existente:
        raise HTTPException(
            status_code=409,
            detail="Ya existe un período con ese nombre"
        )

    try:
        resultado = session.execute(
            text("""
                INSERT INTO sigemu.periodos_academicos
                (
                    nombre,
                    fecha_inicio,
                    fecha_fin,
                    estado
                )
                VALUES
                (
                    :nombre,
                    CAST(:fecha_inicio AS DATE),
                    CAST(:fecha_fin AS DATE),
                    :estado
                )
                RETURNING
                    id,
                    nombre,
                    fecha_inicio,
                    fecha_fin,
                    estado
            """),
            {
                "nombre": periodo.nombre.strip(),
                "fecha_inicio": periodo.fecha_inicio,
                "fecha_fin": periodo.fecha_fin,
                "estado": estado
            }
        ).mappings().one()

        session.commit()

        return dict(resultado)

    except HTTPException:
        session.rollback()
        raise

    except Exception as error:
        session.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                "No fue posible crear el período: "
                f"{error}"
            )
        )


@app.put("/api/v1/periodos/{periodo_id}")
def actualizar_periodo(
    periodo_id: int,
    periodo: PeriodoCreate,
    session: Session = Depends(db),
    usuario=Depends(user)
):
    estado = periodo.estado.upper().strip()

    if estado not in {
        "ABIERTO",
        "CERRADO",
        "FINALIZADO"
    }:
        raise HTTPException(
            status_code=422,
            detail="Estado de período no válido"
        )

    if periodo.fecha_fin <= periodo.fecha_inicio:
        raise HTTPException(
            status_code=422,
            detail=(
                "La fecha final debe ser posterior "
                "a la fecha inicial"
            )
        )

    resultado = session.execute(
        text("""
            UPDATE sigemu.periodos_academicos
            SET
                nombre = :nombre,
                fecha_inicio = CAST(:fecha_inicio AS DATE),
                fecha_fin = CAST(:fecha_fin AS DATE),
                estado = :estado
            WHERE id = :periodo_id
            RETURNING
                id,
                nombre,
                fecha_inicio,
                fecha_fin,
                estado
        """),
        {
            "periodo_id": periodo_id,
            "nombre": periodo.nombre.strip(),
            "fecha_inicio": periodo.fecha_inicio,
            "fecha_fin": periodo.fecha_fin,
            "estado": estado
        }
    ).mappings().first()

    if not resultado:
        session.rollback()

        raise HTTPException(
            status_code=404,
            detail="Período académico no encontrado"
        )

    session.commit()

    return dict(resultado)


@app.delete(
    "/api/v1/periodos/{periodo_id}",
    status_code=204
)
def cerrar_periodo(
    periodo_id: int,
    session: Session = Depends(db),
    usuario=Depends(user)
):
    resultado = session.execute(
        text("""
            UPDATE sigemu.periodos_academicos
            SET estado = 'CERRADO'
            WHERE
                id = :periodo_id
                AND estado <> 'FINALIZADO'
            RETURNING id
        """),
        {
            "periodo_id": periodo_id
        }
    ).first()

    if not resultado:
        session.rollback()

        raise HTTPException(
            status_code=404,
            detail=(
                "Período no encontrado "
                "o ya finalizado"
            )
        )

    session.commit()