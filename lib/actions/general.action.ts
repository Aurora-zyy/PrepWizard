'use server';

import { db } from '@/firebase/admin';
import type { Interview, GetLatestInterviewsParams } from '@/types';

import { db } from "@/firebase/admin";
import { feedbackSchema } from "@/constants";

export async function createFeedback(params: CreateFeedbackParams) {
  const { interviewId, userId, transcript, feedbackId } = params;

  try {
    const formattedTranscript = transcript
      .map(
        (sentence: { role: string; content: string }) =>
          `- ${sentence.role}: ${sentence.content}\n`
      )
      .join("");

    console.log("Formatted transcript:\n", formattedTranscript);

    const { object } = await generateObject({
      model: google("gemini-2.0-flash-001", {
        structuredOutputs: false,
      }),
      schema: feedbackSchema,
      prompt: `
        You are an AI interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories. Be thorough and detailed in your analysis. Don't be lenient with the candidate. If there are mistakes or areas for improvement, point them out.
        Transcript:
        ${formattedTranscript}

        Please score the candidate from 0 to 100 in the following areas. Do not add categories other than the ones provided:
        - **Communication Skills**: Clarity, articulation, structured responses.
        - **Technical Knowledge**: Understanding of key concepts for the role.
        - **Problem-Solving**: Ability to analyze problems and propose solutions.
        - **Cultural & Role Fit**: Alignment with company values and job role.
        - **Confidence & Clarity**: Confidence in responses, engagement, and clarity.
        `,
      system:
        "You are a professional interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories",
    });
    console.log("Generated feedback object:", object);
    if (!object) {
     throw new Error("generateObject returned undefined object");
    }

    const feedback = {
      interviewId: interviewId,
      userId: userId,
      totalScore: object.totalScore,
      categoryScores: object.categoryScores,
      strengths: object.strengths,
      areasForImprovement: object.areasForImprovement,
      finalAssessment: object.finalAssessment,
      createdAt: new Date().toISOString(),
    };

    let feedbackRef;

    if (feedbackId) {
      feedbackRef = db.collection("feedback").doc(feedbackId);
      console.log("Updating existing feedback with ID:", feedbackId);
    } else {
      feedbackRef = db.collection("feedback").doc();
      console.log("Creating new feedback with auto-generated ID:", feedbackRef.id);
    }

    await feedbackRef.set(feedback);
    console.log("Feedback saved successfully with ID:", feedbackRef.id);

    return { success: true, feedbackId: feedbackRef.id };
  } catch (error) {
    console.error("❌ Caught error in createFeedback:", error?.message || error);
    return { success: false, error: error?.message || String(error) };
  }
}


/**
 * Get interviews created by a specific user
 * @param userId The ID of the user
 * @returns An array of interviews
 */
export async function getInterviewsByUserId(
  userId: string
): Promise<Interview[]> {
  if (!userId) {
    return [];
  }

  try {
    const interviews = await db
      .collection('interviews')
      .where('userId', '==', userId)
      .orderBy('createdAt', 'desc')
      .get();

    if (interviews.empty) {
      return [];
    }

    return interviews.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Interview[];
  } catch (error) {
    console.error('Error fetching interviews by user ID:', error);
    return [];
  }
}

export async function getInterviewById(id: string): Promise<Interview | null> {
  const interview = await db.collection("interviews").doc(id).get();

  return interview.data() as Interview | null;
}

export async function getFeedbackByInterviewId(
  params: GetFeedbackByInterviewIdParams
): Promise<Feedback | null> {
  const { interviewId, userId } = params;

  const querySnapshot = await db
    .collection("feedback")
    .where("interviewId", "==", interviewId)
    .where("userId", "==", userId)
    .limit(1)
    .get();

  if (querySnapshot.empty) return null;

  const feedbackDoc = querySnapshot.docs[0];
  return { id: feedbackDoc.id, ...feedbackDoc.data() } as Feedback;
}




/**
 * Get latest interviews available for a user
 * @param params Object containing userId and optional limit
 * @returns An array of interviews
 */
export async function getLatestInterviews(
  params: GetLatestInterviewsParams
): Promise<Interview[]> {
  const { userId, limit = 10 } = params;

  if (!userId) {
    return [];
  }

  try {
    // Get all available interviews that are not created by this user
    const interviews = await db
      .collection('interviews')
      .where('userId', '!=', userId)
      .orderBy('userId')
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();

    if (interviews.empty) {
      return [];
    }

    return interviews.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Interview[];
  } catch (error) {
    console.error('Error fetching latest interviews:', error);
    return [];
  }
}

export async function getLatestInterviewsByUserId(
  userId: string
  ): Promise<Interview[] | null> {
  const interviews = await db
    .collection("interviews")
    .where("userId", "==", userId)
    .orderBy("createdAi", "desc")
    .get();

  return interviews.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Interview[];
}
