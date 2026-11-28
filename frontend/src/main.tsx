import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import "./style.css";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:8000/api/v1",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

type Estudiante = {
  id: number;
  codigo_estudiante: string;
  numero_documento: string;
  nombres: string;
  apellidos: string;
  correo?: string;
  estado: string;
};

type Programa = {
  id: number;
  codigo: string;
  nombre: string;
  nivel: string;
  duracion_semestres: number;
  activo: boolean;
};

type Vista = "dashboard" | "estudiantes" | "programas";

const formularioEstudianteInicial = {
  numero_documento: "",
  nombres: "",
  apellidos: "",
  correo: "",
};

const formularioProgramaInicial = {
  codigo: "",
  nombre: "",
  nivel: "PROFESIONAL",
  duracion_semestres: 8,
};

function App() {
  const [token, setToken] = useState(
    localStorage.getItem("token")
  );

  const [vista, setVista] = useState<Vista>("dashboard");

  const [estudiantes, setEstudiantes] = useState<Estudiante[]>(
    []
  );

  const [programas, setProgramas] = useState<Programa[]>([]);

  const [estadisticas, setEstadisticas] = useState<any>({});

  const [mensaje, setMensaje] = useState("");

  const [error, setError] = useState("");

  const [editandoPrograma, setEditandoPrograma] = useState<
    number | null
  >(null);

  const [formularioEstudiante, setFormularioEstudiante] =
    useState(formularioEstudianteInicial);

  const [formularioPrograma, setFormularioPrograma] =
    useState(formularioProgramaInicial);

  const cargarDatos = async () => {
    try {
      setError("");

      const [
        respuestaEstudiantes,
        respuestaProgramas,
        respuestaDashboard,
      ] = await Promise.all([
        api.get("/estudiantes"),
        api.get("/programas"),
        api.get("/dashboard"),
      ]);

      setEstudiantes(respuestaEstudiantes.data);
      setProgramas(respuestaProgramas.data);
      setEstadisticas(respuestaDashboard.data);
    } catch (err) {
      setError(
        "No fue posible consultar la información del sistema."
      );
    }
  };

  useEffect(() => {
    if (token) {
      cargarDatos();
    }
  }, [token]);

  const iniciarSesion = async (
    evento: React.FormEvent<HTMLFormElement>
  ) => {
    evento.preventDefault();

    setError("");

    const datos = new FormData(evento.currentTarget);
    const parametros = new URLSearchParams();

    parametros.append(
      "username",
      String(datos.get("username"))
    );

    parametros.append(
      "password",
      String(datos.get("password"))
    );

    try {
      const respuesta = await api.post(
        "/auth/login",
        parametros,
        {
          headers: {
            "Content-Type":
              "application/x-www-form-urlencoded",
          },
        }
      );

      localStorage.setItem(
        "token",
        respuesta.data.access_token
      );

      setToken(respuesta.data.access_token);
    } catch (err) {
      setError("Usuario o contraseña incorrectos.");
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem("token");
    setToken(null);
  };

  const crearEstudiante = async (
    evento: React.FormEvent<HTMLFormElement>
  ) => {
    evento.preventDefault();

    try {
      setError("");

      await api.post("/estudiantes", {
        ...formularioEstudiante,
        tipo_documento: "CC",
      });

      setFormularioEstudiante(
        formularioEstudianteInicial
      );

      setMensaje("Estudiante registrado correctamente.");

      await cargarDatos();
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          "No fue posible registrar el estudiante."
      );
    }
  };

  const guardarPrograma = async (
    evento: React.FormEvent<HTMLFormElement>
  ) => {
    evento.preventDefault();

    try {
      setError("");

      const datosPrograma = {
        codigo: formularioPrograma.codigo
          .trim()
          .toUpperCase(),
        nombre: formularioPrograma.nombre.trim(),
        nivel: formularioPrograma.nivel,
        duracion_semestres: Number(
          formularioPrograma.duracion_semestres
        ),
      };

      if (editandoPrograma) {
        await api.put(
          `/programas/${editandoPrograma}`,
          datosPrograma
        );

        setMensaje(
          "Programa académico actualizado correctamente."
        );
      } else {
        await api.post("/programas", datosPrograma);

        setMensaje(
          "Programa académico creado correctamente."
        );
      }

      cancelarEdicionPrograma();
      await cargarDatos();
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          "No fue posible guardar el programa."
      );
    }
  };

  const seleccionarPrograma = (programa: Programa) => {
    setEditandoPrograma(programa.id);

    setFormularioPrograma({
      codigo: programa.codigo,
      nombre: programa.nombre,
      nivel: programa.nivel,
      duracion_semestres: programa.duracion_semestres,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const cancelarEdicionPrograma = () => {
    setEditandoPrograma(null);

    setFormularioPrograma(
      formularioProgramaInicial
    );
  };

  const eliminarPrograma = async (programa: Programa) => {
    const confirmar = window.confirm(
      `¿Desea inactivar el programa ${programa.nombre}?`
    );

    if (!confirmar) {
      return;
    }

    try {
      setError("");

      await api.delete(`/programas/${programa.id}`);

      setMensaje(
        "Programa académico inactivado correctamente."
      );

      if (editandoPrograma === programa.id) {
        cancelarEdicionPrograma();
      }

      await cargarDatos();
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          "No fue posible inactivar el programa."
      );
    }
  };

  if (!token) {
    return (
      <main className="login">
        <form onSubmit={iniciarSesion}>
          <h1>SIGEMU</h1>

          <p>Sistema Integrado de Gestión Universitaria</p>

          <label>
            Usuario
            <input
              name="username"
              defaultValue="admin"
              required
            />
          </label>

          <label>
            Contraseña
            <input
              name="password"
              type="password"
              defaultValue="Admin123*"
              required
            />
          </label>

          <button type="submit">Ingresar</button>

          {error && (
            <p className="mensaje-error">{error}</p>
          )}
        </form>
      </main>
    );
  }

  return (
    <>
      <header>
        <b>SIGEMU</b>

        <nav>
          <button
            type="button"
            onClick={() => setVista("dashboard")}
          >
            Dashboard
          </button>

          <button
            type="button"
            onClick={() => setVista("estudiantes")}
          >
            Estudiantes
          </button>

          <button
            type="button"
            onClick={() => setVista("programas")}
          >
            Programas
          </button>
        </nav>

        <button type="button" onClick={cerrarSesion}>
          Cerrar sesión
        </button>
      </header>

      <main>
        {mensaje && (
          <div className="mensaje-exito">
            {mensaje}

            <button
              type="button"
              onClick={() => setMensaje("")}
            >
              ×
            </button>
          </div>
        )}

        {error && (
          <div className="mensaje-error panel-mensaje">
            {error}

            <button
              type="button"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}

        {vista === "dashboard" && (
          <>
            <h1>Panel principal</h1>

            <section className="cards">
              <article>
                <span>Estudiantes</span>
                <strong>
                  {estadisticas.estudiantes || 0}
                </strong>
              </article>

              <article>
                <span>Programas</span>
                <strong>{programas.length}</strong>
              </article>

              <article>
                <span>Matrículas</span>
                <strong>
                  {estadisticas.matriculas || 0}
                </strong>
              </article>

              <article>
                <span>Recaudo</span>
                <strong>
                  $
                  {Number(
                    estadisticas.recaudo || 0
                  ).toLocaleString("es-CO")}
                </strong>
              </article>

              <article>
                <span>Cartera</span>
                <strong>
                  $
                  {Number(
                    estadisticas.cartera || 0
                  ).toLocaleString("es-CO")}
                </strong>
              </article>
            </section>

            <section className="panel">
              <h2>Bienvenido a SIGEMU</h2>

              <p>
                Utilice el menú superior para gestionar
                estudiantes y programas académicos.
              </p>
            </section>
          </>
        )}

        {vista === "estudiantes" && (
          <>
            <h1>Gestión de estudiantes</h1>

            <section className="panel">
              <h2>Nuevo estudiante</h2>

              <form
                className="grid"
                onSubmit={crearEstudiante}
              >
                <input
                  required
                  placeholder="Número de documento"
                  value={
                    formularioEstudiante.numero_documento
                  }
                  onChange={(evento) =>
                    setFormularioEstudiante({
                      ...formularioEstudiante,
                      numero_documento:
                        evento.target.value,
                    })
                  }
                />

                <input
                  required
                  placeholder="Nombres"
                  value={formularioEstudiante.nombres}
                  onChange={(evento) =>
                    setFormularioEstudiante({
                      ...formularioEstudiante,
                      nombres: evento.target.value,
                    })
                  }
                />

                <input
                  required
                  placeholder="Apellidos"
                  value={formularioEstudiante.apellidos}
                  onChange={(evento) =>
                    setFormularioEstudiante({
                      ...formularioEstudiante,
                      apellidos: evento.target.value,
                    })
                  }
                />

                <input
                  type="email"
                  placeholder="Correo"
                  value={formularioEstudiante.correo}
                  onChange={(evento) =>
                    setFormularioEstudiante({
                      ...formularioEstudiante,
                      correo: evento.target.value,
                    })
                  }
                />

                <button type="submit">Guardar</button>
              </form>
            </section>

            <section className="panel">
              <h2>Estudiantes registrados</h2>

              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Documento</th>
                      <th>Nombre</th>
                      <th>Correo</th>
                      <th>Estado</th>
                    </tr>
                  </thead>

                  <tbody>
                    {estudiantes.map((estudiante) => (
                      <tr key={estudiante.id}>
                        <td>
                          {estudiante.codigo_estudiante}
                        </td>

                        <td>
                          {estudiante.numero_documento}
                        </td>

                        <td>
                          {estudiante.nombres}{" "}
                          {estudiante.apellidos}
                        </td>

                        <td>{estudiante.correo}</td>

                        <td>{estudiante.estado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {vista === "programas" && (
          <>
            <h1>Programas académicos</h1>

            <section className="panel">
              <h2>
                {editandoPrograma
                  ? "Editar programa"
                  : "Nuevo programa"}
              </h2>

              <form
                className="grid-programas"
                onSubmit={guardarPrograma}
              >
                <label>
                  Código
                  <input
                    required
                    maxLength={20}
                    placeholder="Ejemplo: ING-SIS"
                    value={formularioPrograma.codigo}
                    onChange={(evento) =>
                      setFormularioPrograma({
                        ...formularioPrograma,
                        codigo: evento.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Nombre
                  <input
                    required
                    placeholder="Nombre del programa"
                    value={formularioPrograma.nombre}
                    onChange={(evento) =>
                      setFormularioPrograma({
                        ...formularioPrograma,
                        nombre: evento.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Nivel
                  <select
                    value={formularioPrograma.nivel}
                    onChange={(evento) =>
                      setFormularioPrograma({
                        ...formularioPrograma,
                        nivel: evento.target.value,
                      })
                    }
                  >
                    <option value="TECNICO">
                      Técnico
                    </option>

                    <option value="TECNOLOGICO">
                      Tecnológico
                    </option>

                    <option value="PROFESIONAL">
                      Profesional
                    </option>

                    <option value="ESPECIALIZACION">
                      Especialización
                    </option>

                    <option value="MAESTRIA">
                      Maestría
                    </option>
                  </select>
                </label>

                <label>
                  Duración en semestres
                  <input
                    required
                    type="number"
                    min="1"
                    max="20"
                    value={
                      formularioPrograma.duracion_semestres
                    }
                    onChange={(evento) =>
                      setFormularioPrograma({
                        ...formularioPrograma,
                        duracion_semestres: Number(
                          evento.target.value
                        ),
                      })
                    }
                  />
                </label>

                <div className="acciones-formulario">
                  <button type="submit">
                    {editandoPrograma
                      ? "Actualizar"
                      : "Guardar"}
                  </button>

                  {editandoPrograma && (
                    <button
                      type="button"
                      className="boton-secundario"
                      onClick={cancelarEdicionPrograma}
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="panel">
              <h2>Programas registrados</h2>

              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Nombre</th>
                      <th>Nivel</th>
                      <th>Duración</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>

                  <tbody>
                    {programas.map((programa) => (
                      <tr key={programa.id}>
                        <td>{programa.codigo}</td>

                        <td>{programa.nombre}</td>

                        <td>{programa.nivel}</td>

                        <td>
                          {programa.duracion_semestres}{" "}
                          semestres
                        </td>

                        <td>
                          {programa.activo
                            ? "Activo"
                            : "Inactivo"}
                        </td>

                        <td className="acciones-tabla">
                          <button
                            type="button"
                            onClick={() =>
                              seleccionarPrograma(programa)
                            }
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            className="boton-peligro"
                            onClick={() =>
                              eliminarPrograma(programa)
                            }
                          >
                            Inactivar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <App />
);