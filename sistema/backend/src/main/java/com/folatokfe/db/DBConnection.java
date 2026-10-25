package com.folatokfe.db;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public class DBConnection {
    private static final String URL = System.getenv().getOrDefault(
            "FOLATOKFE_DB_URL",
            "jdbc:mysql://localhost:3306/folatokfe_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC");
    private static final String USER = System.getenv().getOrDefault("FOLATOKFE_DB_USER", "root");
    private static final String PASS = System.getenv().getOrDefault("FOLATOKFE_DB_PASSWORD", "");

    public static Connection getConnection() throws SQLException {
        try {
            // Tomcat no registra solo el driver que va dentro del WAR
            Class.forName("com.mysql.cj.jdbc.Driver");
        } catch (ClassNotFoundException e) {
            throw new SQLException("No se encontró el driver de MySQL en el WAR", e);
        }
        return DriverManager.getConnection(URL, USER, PASS);
    }
}
