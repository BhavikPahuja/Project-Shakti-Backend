# Project Shakti - Disaster Preparedness Backend

A comprehensive backend system for a multi-role disaster preparedness and response application built with Node.js, Express.js, and MongoDB.

## Features

- **Multi-role Authentication**: Support for students, teachers, parents, and admins
- **Task Management**: Students can submit geo-tagged tasks with photos
- **Progress Tracking**: Comprehensive progress monitoring with streaks and levels
- **Risk Assessment**: Real-time disaster risk scoring based on weather data
- **File Upload**: Secure image upload for task submissions
- **JWT Authentication**: Secure token-based authentication

## Technology Stack

- **Backend**: Node.js with Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT with bcrypt password hashing
- **File Upload**: Multer for handling multipart/form-data
- **Weather API**: OpenWeatherMap integration
- **Environment**: dotenv for configuration management

## Quick Start

### Prerequisites

- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- OpenWeatherMap API key

### Installation

1. **Clone and navigate to the project**:

   ```bash
   cd Backend
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Edit the `.env` file with your configurations:

   ```env
   MONGODB_URI=mongodb://localhost:27017/project-shakti
   JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
   JWT_EXPIRES_IN=7d
   PORT=5000
   WEATHER_API_KEY=your_openweathermap_api_key_here
   WEATHER_API_URL=https://api.openweathermap.org/data/2.5/weather
   MAX_FILE_SIZE=5242880
   UPLOAD_PATH=./uploads
   ```

4. **Start the server**:

   ```bash
   # Development mode with auto-restart
   npm run dev

   # Production mode
   npm start
   ```

The server will start on `http://localhost:5000`

## API Documentation

### Authentication Endpoints

#### Register User

- **POST** `/api/auth/register`
- **Body**:
  ```json
  {
    "name": "John Doe",
    "email": "john@example.com",
    "password": "password123",
    "role": "student"
  }
  ```
- **Roles**: `student`, `teacher`, `parent`, `admin`

#### Login

- **POST** `/api/auth/login`
- **Body**:
  ```json
  {
    "email": "john@example.com",
    "password": "password123"
  }
  ```

#### Get Current User

- **GET** `/api/auth/me`
- **Headers**: `Authorization: Bearer <token>`

### User Management

#### Get Users by Role

- **GET** `/api/users/:role`
- **Access**: Teachers and Admins only
- **Query Parameters**: `page`, `limit`, `search`
- **Example**: `/api/users/student?page=1&limit=10&search=john`

#### Get User Profile

- **GET** `/api/users/profile/:userId`
- **Access**: Admin, Teacher, or own profile

#### Update Profile

- **PUT** `/api/users/profile/:userId`
- **Access**: Admin or own profile
- **Body**:
  ```json
  {
    "name": "Updated Name",
    "email": "newemail@example.com"
  }
  ```

### Task Management

#### Submit Task

- **POST** `/api/tasks/submit`
- **Access**: Students only
- **Content-Type**: `multipart/form-data`
- **Body**:
  ```
  taskName: "Emergency Drill Practice"
  description: "Completed fire evacuation drill"
  latitude: "28.6139"
  longitude: "77.2090"
  address: "New Delhi, India"
  photo: [image file]
  ```

#### Get Student Tasks

- **GET** `/api/tasks/student/:studentId`
- **Query Parameters**: `page`, `limit`, `status`
- **Example**: `/api/tasks/student/123?status=completed&page=1&limit=5`

#### Get All Tasks

- **GET** `/api/tasks/all`
- **Access**: Teachers and Admins only
- **Query Parameters**: `page`, `limit`, `status`, `search`

#### Verify Task

- **PUT** `/api/tasks/:taskId/verify`
- **Access**: Teachers and Admins only
- **Body**:
  ```json
  {
    "feedback": "Great work on the drill!",
    "points": 30
  }
  ```

### Progress Tracking

#### Get Student Progress

- **GET** `/api/progress/:studentId`
- **Access**: Admin, Teacher, or own progress
- **Response includes**: progress data, statistics, recent tasks, weekly progress

#### Get Detailed Progress

- **GET** `/api/progress/:studentId/detailed`
- **Query Parameters**: `page`, `limit`
- **Response includes**: task history, monthly progress charts

#### Award Badge

- **POST** `/api/progress/:studentId/badge`
- **Access**: Teachers and Admins only
- **Body**:
  ```json
  {
    "name": "Emergency Hero",
    "description": "Completed 10 emergency preparedness tasks"
  }
  ```

### Risk Assessment

#### Calculate Risk for Location

- **GET** `/api/risk/:location`
- **Example**: `/api/risk/New Delhi` or `/api/risk/Mumbai`
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "location": "New Delhi",
      "riskScore": 45,
      "threatLevel": "Moderate Risk",
      "threatColor": "#ffc107",
      "description": "Weather conditions require attention and preparation",
      "riskFactors": [...],
      "weatherData": {...}
    }
  }
  ```

#### Calculate Risk by Coordinates

- **GET** `/api/risk/coordinates/:lat/:lon`
- **Example**: `/api/risk/coordinates/28.6139/77.2090`

#### Bulk Risk Assessment

- **POST** `/api/risk/bulk`
- **Body**:
  ```json
  {
    "locations": ["New Delhi", "Mumbai", "Chennai", "Kolkata"]
  }
  ```

## Data Models

### User

- `name`: String (required)
- `email`: String (required, unique)
- `password`: String (required, hashed)
- `role`: Enum ['student', 'teacher', 'parent', 'admin']
- `createdAt`, `updatedAt`: Timestamps

### Task

- `taskName`: String (required)
- `description`: String (required)
- `completion_status`: Enum ['pending', 'in_progress', 'completed', 'verified']
- `student`: ObjectId (User reference)
- `submissionDate`: Date
- `photoUrl`: String
- `geoLocation`: Object (latitude, longitude, address)
- `points`: Number
- `feedback`: String
- `verifiedBy`: ObjectId (User reference)

### StudentProgress

- `student`: ObjectId (User reference, unique)
- `tasks`: Array of task references with completion details
- `completion_score`: Number
- `daily_streak`: Number
- `totalTasksCompleted`: Number
- `averageScore`: Number
- `badges`: Array of earned badges
- `level`: Number

### DisasterThreshold

- `name`: String (unique)
- `type`: Enum ['rainfall', 'temperature', 'wind_speed', 'humidity', 'pressure']
- `value`: Number
- `unit`: String
- `riskPoints`: Number
- `description`: String

## Risk Scoring Logic

The risk assessment system evaluates weather conditions against predefined thresholds:

### Weather Parameters Monitored

- **Rainfall**: Heavy rainfall threshold (120 mm/h) = 30 points
- **Temperature**:
  - Extreme high (≥40°C) = 25 points
  - Extreme low (≤-10°C) = 20 points
- **Wind Speed**:
  - High (≥50 km/h) = 35 points
  - Very high (≥80 km/h) = 50 points
- **Atmospheric Pressure**: Low (≤980 hPa) = 15 points
- **Humidity**: High (≥90%) = 10 points

### Threat Levels

- **Low Risk** (0-25): Normal conditions
- **Moderate Risk** (26-50): Attention required
- **High Risk** (51-75): Significant risk, take precautions
- **Severe Risk** (76-100): Dangerous conditions
- **Extreme Risk** (101+): Emergency protocols

## File Structure

```
Backend/
├── server.js                 # Main application entry point
├── package.json              # Dependencies and scripts
├── .env                      # Environment variables
├── models/                   # Database models
│   ├── User.js
│   ├── Task.js
│   ├── StudentProgress.js
│   └── DisasterThreshold.js
├── routes/                   # API route handlers
│   ├── auth.js
│   ├── users.js
│   ├── tasks.js
│   ├── progress.js
│   └── risk.js
├── middleware/               # Custom middleware
│   └── auth.js
├── data/                     # Static data files
│   └── disaster_thresholds.json
├── uploads/                  # File upload directory
└── risk-logic.js            # Risk assessment logic
```

## Security Features

- **Password Hashing**: bcrypt with salt rounds
- **JWT Authentication**: Secure token-based auth
- **Role-Based Access Control**: Granular permissions
- **File Upload Security**: Type and size validation
- **Input Validation**: Comprehensive request validation
- **Error Handling**: Secure error responses

## Environment Variables

| Variable          | Description                | Default                                    |
| ----------------- | -------------------------- | ------------------------------------------ |
| `MONGODB_URI`     | MongoDB connection string  | `mongodb://localhost:27017/project-shakti` |
| `JWT_SECRET`      | Secret key for JWT signing | Required                                   |
| `JWT_EXPIRES_IN`  | Token expiration time      | `7d`                                       |
| `PORT`            | Server port                | `5000`                                     |
| `WEATHER_API_KEY` | OpenWeatherMap API key     | Required                                   |
| `WEATHER_API_URL` | Weather API base URL       | OpenWeatherMap URL                         |
| `MAX_FILE_SIZE`   | Maximum upload file size   | `5242880` (5MB)                            |
| `UPLOAD_PATH`     | File upload directory      | `./uploads`                                |

## API Testing

You can test the API using tools like Postman, Insomnia, or curl. Here are some example requests:

### Register a Student

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "password123",
    "role": "student"
  }'
```

### Get Risk Assessment

```bash
curl -X GET http://localhost:5000/api/risk/Mumbai \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Error Handling

The API returns consistent error responses:

```json
{
  "success": false,
  "message": "Error description",
  "errors": ["Detailed error messages"],
  "code": "ERROR_CODE"
}
```

## Contributing

1. Follow the existing code structure and naming conventions
2. Add proper error handling and validation
3. Update API documentation for new endpoints
4. Test thoroughly before deployment

## License

This project is part of a hackathon submission for disaster preparedness and response systems.
