package com.folatokfe.servlet;

import com.folatokfe.db.DBConnection;
import com.folatokfe.model.Movimiento;
import com.google.gson.Gson;
import com.google.gson.JsonObject;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import javax.servlet.ServletException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

@WebServlet(name = "MovimientoServlet", urlPatterns = {"/api/movimientos"})
public class MovimientoServlet extends HttpServlet {
    private static final Gson GSON = new Gson();
    private static final List<String> TIPOS = Arrays.asList("ingreso", "gasto", "inversion", "compra_credito");
    private static final List<String> CATEGORIAS = Arrays.asList("materia_prima", "empaque", "transporte", "otro");
    private static final List<String> FINALIDADES = Arrays.asList("corporativa", "didactica", "emocional");
    private static final List<String> ALLOWED_ORIGINS = Arrays.asList(
            System.getenv().getOrDefault("FOLATOKFE_ALLOWED_ORIGINS",
                    "http://127.0.0.1:5500,http://localhost:5500").split("\\s*,\\s*"));

    private void setCorsHeaders(HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        request.setCharacterEncoding("UTF-8"); // evita dañar tildes y ñ
        response.setCharacterEncoding("UTF-8");
        String origin = request.getHeader("Origin");
        if (origin != null && ALLOWED_ORIGINS.contains(origin)) {
            response.setHeader("Access-Control-Allow-Origin", origin);
        }
        response.setHeader("Vary", "Origin");
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type");
        response.setContentType("application/json;charset=UTF-8");
    }

    private void writeError(HttpServletResponse response, int status, String message)
            throws IOException {
        response.setStatus(status);
        JsonObject error = new JsonObject();
        error.addProperty("error", message);
        GSON.toJson(error, response.getWriter());
    }

    private String getRequiredString(JsonObject json, String field) {
        if (json == null || !json.has(field) || json.get(field).isJsonNull()) {
            throw new IllegalArgumentException("Falta el campo " + field);
        }
        String value = json.get(field).getAsString().trim();
        if (value.isEmpty()) {
            throw new IllegalArgumentException("El campo " + field + " es obligatorio");
        }
        return value;
    }

    private String getOptionalString(JsonObject json, String field) {
        if (json == null || !json.has(field) || json.get(field).isJsonNull()) {
            return null;
        }
        String value = json.get(field).getAsString().trim();
        return value.isEmpty() ? null : value;
    }

    @Override
    protected void doOptions(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        setCorsHeaders(request, response);
        response.setStatus(HttpServletResponse.SC_NO_CONTENT);
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        setCorsHeaders(request, response);
        List<Movimiento> lista = new ArrayList<>();

        try (Connection conn = DBConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT * FROM movimientos ORDER BY fecha DESC, id DESC")) {

            while (rs.next()) {
                Movimiento m = new Movimiento();
                m.setId(rs.getInt("id"));
                m.setTipo(rs.getString("tipo"));
                m.setMonto(rs.getBigDecimal("monto"));
                m.setConcepto(rs.getString("concepto"));
                m.setCategoria(rs.getString("categoria"));
                m.setFecha(rs.getString("fecha"));
                m.setEstado(rs.getString("estado"));
                m.setFinalidad(rs.getString("finalidad"));
                lista.add(m);
            }
            GSON.toJson(lista, response.getWriter());
        } catch (Exception e) {
            getServletContext().log("Error al consultar movimientos", e);
            writeError(response, HttpServletResponse.SC_INTERNAL_SERVER_ERROR,
                    "No se pudieron consultar los movimientos");
        }
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        setCorsHeaders(request, response);
        String tipo;
        BigDecimal monto;
        String concepto;
        String categoria;
        LocalDate fecha;
        String estado;
        String finalidad;

        try {
            JsonObject json = GSON.fromJson(request.getReader(), JsonObject.class);
            tipo = getRequiredString(json, "tipo");
            if (!TIPOS.contains(tipo)) {
                throw new IllegalArgumentException("Tipo de movimiento no válido");
            }

            if (!json.has("monto") || json.get("monto").isJsonNull()) {
                throw new IllegalArgumentException("Falta el campo monto");
            }
            try {
                monto = json.get("monto").getAsBigDecimal();
            } catch (RuntimeException e) {
                throw new IllegalArgumentException("El monto no es un número válido");
            }
            if (monto.signum() <= 0) {
                throw new IllegalArgumentException("El monto debe ser mayor que cero");
            }
            try {
                monto = monto.setScale(2, RoundingMode.UNNECESSARY);
            } catch (ArithmeticException e) {
                throw new IllegalArgumentException("El monto admite como máximo 2 decimales");
            }
            if (monto.compareTo(new BigDecimal("99999999.99")) > 0) {
                throw new IllegalArgumentException("El monto supera el máximo permitido");
            }

            concepto = getRequiredString(json, "concepto");
            if (concepto.codePointCount(0, concepto.length()) > 255) {
                throw new IllegalArgumentException("El concepto no puede superar 255 caracteres");
            }
            try {
                fecha = LocalDate.parse(getRequiredString(json, "fecha"));
            } catch (java.time.format.DateTimeParseException e) {
                throw new IllegalArgumentException("La fecha no es válida");
            }
            categoria = getOptionalString(json, "categoria");
            estado = getOptionalString(json, "estado");
            finalidad = getOptionalString(json, "finalidad");
            if ("inversion".equals(tipo)) {
                finalidad = null;
            } else if (finalidad != null && !FINALIDADES.contains(finalidad)) {
                throw new IllegalArgumentException("Finalidad no válida");
            }

            // La categoría aplica a gastos y compras a crédito
            boolean llevaCategoria = "gasto".equals(tipo) || "compra_credito".equals(tipo);
            if (llevaCategoria) {
                if (!CATEGORIAS.contains(categoria)) {
                    throw new IllegalArgumentException("Seleccione una categoría válida");
                }
            } else {
                categoria = null;
            }

            if ("compra_credito".equals(tipo)) {
                if (estado == null) {
                    estado = "pendiente";
                }
                if (!Arrays.asList("pendiente", "pagado").contains(estado)) {
                    throw new IllegalArgumentException("Estado de crédito no válido");
                }
            } else {
                estado = "pagado";
            }
        } catch (IllegalArgumentException e) {
            writeError(response, HttpServletResponse.SC_BAD_REQUEST,
                    "Solicitud inválida: " + e.getMessage());
            return;
        } catch (RuntimeException e) {
            writeError(response, HttpServletResponse.SC_BAD_REQUEST,
                    "Solicitud inválida: formato de datos incorrecto");
            return;
        }

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(
                 "INSERT INTO movimientos (tipo, monto, concepto, categoria, fecha, estado, finalidad) VALUES (?,?,?,?,?,?,?)")) {

            ps.setString(1, tipo);
            ps.setBigDecimal(2, monto);
            ps.setString(3, concepto);
            ps.setString(4, categoria);
            ps.setDate(5, Date.valueOf(fecha));
            ps.setString(6, estado);
            ps.setString(7, finalidad);
            ps.executeUpdate();

            response.setStatus(HttpServletResponse.SC_CREATED);
            JsonObject result = new JsonObject();
            result.addProperty("message", "Registrado correctamente");
            GSON.toJson(result, response.getWriter());
        } catch (Exception e) {
            getServletContext().log("Error al guardar movimiento", e);
            writeError(response, HttpServletResponse.SC_INTERNAL_SERVER_ERROR,
                    "No se pudo guardar el movimiento");
        }
    }

    // PUT /api/movimientos?id=5  -> marca una compra a crédito como pagada
    @Override
    protected void doPut(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        setCorsHeaders(request, response);
        int id;
        try {
            id = Integer.parseInt(request.getParameter("id"));
        } catch (NumberFormatException e) {
            writeError(response, HttpServletResponse.SC_BAD_REQUEST, "Id no válido");
            return;
        }

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(
                 "UPDATE movimientos SET estado = 'pagado' WHERE id = ? AND tipo = 'compra_credito'")) {
            ps.setInt(1, id);
            if (ps.executeUpdate() == 0) {
                writeError(response, HttpServletResponse.SC_NOT_FOUND,
                        "No se encontró una compra a crédito con ese id");
                return;
            }
            JsonObject result = new JsonObject();
            result.addProperty("message", "Marcado como pagado");
            GSON.toJson(result, response.getWriter());
        } catch (Exception e) {
            getServletContext().log("Error al actualizar movimiento", e);
            writeError(response, HttpServletResponse.SC_INTERNAL_SERVER_ERROR,
                    "No se pudo actualizar el movimiento");
        }
    }

    // DELETE /api/movimientos?id=5  -> elimina un movimiento
    @Override
    protected void doDelete(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        setCorsHeaders(request, response);
        int id;
        try {
            id = Integer.parseInt(request.getParameter("id"));
        } catch (NumberFormatException e) {
            writeError(response, HttpServletResponse.SC_BAD_REQUEST, "Id no válido");
            return;
        }

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM movimientos WHERE id = ?")) {
            ps.setInt(1, id);
            if (ps.executeUpdate() == 0) {
                writeError(response, HttpServletResponse.SC_NOT_FOUND, "No se encontró el movimiento");
                return;
            }
            JsonObject result = new JsonObject();
            result.addProperty("message", "Eliminado correctamente");
            GSON.toJson(result, response.getWriter());
        } catch (Exception e) {
            getServletContext().log("Error al eliminar movimiento", e);
            writeError(response, HttpServletResponse.SC_INTERNAL_SERVER_ERROR,
                    "No se pudo eliminar el movimiento");
        }
    }
}
