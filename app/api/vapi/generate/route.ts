import { generateText } from "ai";
import { google } from "@ai-sdk/google";

import { db } from "@/firebase/admin";
import { getRandomInterviewCover } from "@/lib/utils";

export async function POST(request: Request) {
  console.log (" === API route called === ");
  
  const { type, role, level, techstack, amount, userid } = await request.json();
  console.log("Parsed data:", { type, role, level, techstack, amount, userid });

  // Test Firebase connection first
    console.log("Testing Firebase connection...");
    try {
      const testDoc = await db.collection("test").doc("connection").get();
      console.log("Firebase connection successful");
    } catch (firebaseError) {
      console.error("Firebase connection failed:", firebaseError);
      return Response.json({ 
        success: false, 
        error: "Firebase connection failed",
        details: firebaseError.message
      }, { status: 500 });
    }
  
  try {
    console.log("Starting interview generation...", { type, role, level, techstack, amount, userid});
    const { text: questions } = await generateText({
      model: google("gemini-2.0-flash-001"),
      prompt: `Prepare questions for a job interview.
        The job role is ${role}.
        The job experience level is ${level}.
        The tech stack used in the job is: ${techstack}.
        The focus between behavioural and technical questions should lean towards: ${type}.
        The amount of questions required is: ${amount}.
        Please return only the questions, without any additional text.
        The questions are going to be read by a voice assistant so do not use "/" or "*" or any other special characters which might break the voice assistant.

        Do not include any additional explanation or formatting characters.
       
        IMPORTANT: Return ONLY a valid JSON array of questions. Do not include any markdown formatting, code blocks, or additional text.
        
        Format: ["Question 1", "Question 2", "Question 3"]
        
        Return only the JSON array, nothing else.
        
        Thank you! <3
    `,
    });

    console.log("Generated questions text:",questions);



    // Add validation and better error handling for JSON parsing
    let parsedQuestions;
    try {
      parsedQuestions = JSON.parse(questions);
      console.log("Successfully parsed questions:", parsedQuestions);
    } catch (parseError) {
      console.error("Failed to parse questions as JSON:", parseError);
      console.error("Raw questions text:", questions);
      return Response.json({ 
        success: false, 
        error: {
          message: "Failed to parse AI response as JSON",
          rawResponse: questions,
          parseError: parseError.message
        }
      }, { status: 500 });
    }

    // Validate that parsedQuestions is an array
    if (!Array.isArray(parsedQuestions)) {
      console.error("Parsed questions is not an array:", parsedQuestions);
      return Response.json({ 
        success: false, 
        error: {
          message: "AI response is not a valid array of questions",
          parsedResponse: parsedQuestions
        }
      }, { status: 500 });
    }
    
    const interview = {
      role: role,
      type: type,
      level: level,
      techstack: techstack.split(","),
      questions: parsedQuestions,
      userId: userid,
      finalized: true,
      coverImage: getRandomInterviewCover(),
      createdAt: new Date().toISOString(),
    };

    console.log("Attempting to save interview to Firebase:", interview);
    
    //add ref and then return ref.id to see if the collection is successful. 
    const ref = await db.collection("interviews").add(interview);
    console.log("Successfully saved interview withId:", ref.id);

    return Response.json({ success: true, interviewId: ref.id, questions: interview.questions}, { status: 200 });
  } catch (error) {
    console.error("Interview Generation  Error:", error);
    return Response.json({ 
      success: false, 
      error: {
        message: error?.message || 'Unknown error',
        stack: error?.stack || null,
        raw: JSON.stringify(error, Object.getOwnPropertyNames(error)),
      },
    }, { status: 500 });
  }
}

export async function GET() {
  return Response.json({ success: true, data: "Thank you!" }, { status: 200 });
}
