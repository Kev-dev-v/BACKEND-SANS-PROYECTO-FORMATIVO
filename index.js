const express = require('express');
const cors = require('cors');
const fs = require('fs');
const pool = require('./config/db');
const path = require('path');

const fichaController = require('./controllers/fichaController');

const app = express();

const fichaRoutes = require('./routes/fichaRoutes');
const opcionesRoutes = require('./routes/opcionesFichas');
const opcionesAprendizRoutes = require('./routes/agregarAprendizRotes/opcionesAprendiz');
const detallesVistaRoutes = require('./routes/detallesVistaRoutes/detallesVistaRoutes')
const estadosRouter = require('./routes/agregarAprendizRotes/opcionesAprendiz'); 
const editarAprendiz = require('./routes/edtarAprendicesRoutes')
const routesLogin = require('./routes/loginRoutes/routesLogin')

const juiciosRouter = require('./routes/juiciosEvaluativosRoutes/juiciosRouter');
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


const programaFormacionRoutes = require('./routes/programasFormacionRoutes');
const usuariosRoutes = require("./routes/usuarios/addUsuario");
const programasRoutes = require("./routes/programasFormacionRoutes");

const aprendicesRoutes = require('./routes/routesAprendices/routesAprendiz');

const dashboardRoutes = require('./routes/routesDasboard/routesDashboard');

const deshabilitadosRoutes = require('./routes/historialRouter/deshabilitados'); 


app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


// app.use('/api', programaRoutes);

app.use('/api/fichas', fichaRoutes);
app.use('/api/', opcionesRoutes);
app.use('/api/fichas_formacion', opcionesRoutes);


app.use('/api/aprendices', detallesVistaRoutes);
app.use('/api/estados-editar', editarAprendiz); 
app.use('/api/detalle-ficha', detallesVistaRoutes)
app.use('/api/observaciones', detallesVistaRoutes);
app.use('/api', detallesVistaRoutes); 

app.use('/api', opcionesAprendizRoutes);// manejará /api/enums

app.use('/api', estadosRouter);
app.use('/api', opcionesRoutes);
app.use('/api', opcionesAprendizRoutes);
app.use('/api', usuariosRoutes);

app.use('/api', routesLogin);
app.use('/api/aprendices', opcionesRoutes);


app.use('/api/juicios', juiciosRouter);


app.use('/api', programaFormacionRoutes)


app.use('/api', routesLogin);

app.use("/api", programasRoutes);

app.use('/api/aprendices', aprendicesRoutes); 

app.use('/api/dashboard', dashboardRoutes);

app.use("/api/deshabilitados", deshabilitadosRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});
