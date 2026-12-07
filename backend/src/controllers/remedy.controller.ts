import { Request, Response } from 'express';
import { Remedy } from '../models/Remedy.js';
import { notifyRemedyChange } from '../services/notifications.js';

/**
 * The mobile app only ever gets approved ("Verified") remedies. The admin panel asks
 * with `all=1` to also see drafts and pending ones.
 */
const wantsAll = (req: Request) => req.query.all === '1';

export const getRemedies = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category } = req.query;
    const filter: Record<string, unknown> = category ? { category: String(category).toLowerCase().trim() } : {};
    if (!wantsAll(req)) filter.status = 'Verified';

    // lean() returns plain objects, skipping Mongoose document hydration
    const remedies = await Remedy.find(filter).sort({ createdAt: -1 }).lean();

    // Format response to ensure both `id` and `_id` are available
    const formatted = remedies.map((obj) => ({
      ...obj,
      id: obj._id.toString(),
    }));

    res.json({
      status: 'success',
      count: formatted.length,
      data: formatted,
    });
  } catch (error: any) {
    console.error('Error fetching remedies:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch remedies',
    });
  }
};

export const getRemedyById = async (req: Request, res: Response): Promise<void> => {
  try {
    const remedy = await Remedy.findById(req.params.id);
    if (!remedy || (!wantsAll(req) && remedy.status !== 'Verified')) {
      res.status(404).json({
        status: 'error',
        message: 'Remedy not found',
      });
      return;
    }

    const obj = remedy.toObject();
    res.json({
      status: 'success',
      data: { ...obj, id: obj._id.toString() },
    });
  } catch (error: any) {
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch remedy',
    });
  }
};

export const createRemedy = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      category,
      excerpt,
      description,
      imageUrl,
      symptoms,
      uses,
      precautions,
      dosage,
      preparation,
      variety,
      habitat,
      lifespan,
      notes,
      status,
      addedBy,
      addedOn,
    } = req.body;

    if (!name || !category || !description) {
      res.status(400).json({
        status: 'error',
        message: 'Name, category, and description are required.',
      });
      return;
    }

    const newRemedy = await Remedy.create({
      name: name.trim(),
      category: category.trim().toLowerCase(),
      excerpt: excerpt?.trim() || '',
      description: description.trim(),
      imageUrl: imageUrl?.trim() || '',
      symptoms: Array.isArray(symptoms) ? symptoms : symptoms ? [symptoms] : [],
      uses: Array.isArray(uses) ? uses : uses ? [uses] : [],
      precautions: precautions?.trim() || '',
      dosage: dosage?.trim() || '',
      preparation: preparation?.trim() || '',
      variety: variety?.trim() || '',
      habitat: habitat?.trim() || '',
      lifespan: lifespan?.trim() || '',
      notes: notes?.trim() || '',
      status: status || 'Draft',
      addedBy: addedBy || 'Admin',
      addedOn: addedOn || undefined,
    });

    const obj = newRemedy.toObject();
    // Live (Verified) items appear in the app's notification feed right away
    if (obj.status === 'Verified') await notifyRemedyChange('added', obj);
    res.status(201).json({
      status: 'success',
      data: { ...obj, id: obj._id.toString() },
    });
  } catch (error: any) {
    console.error('Error creating remedy:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create remedy',
    });
  }
};

export const updateRemedy = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const remedy = await Remedy.findById(id);

    if (!remedy) {
      res.status(404).json({
        status: 'error',
        message: 'Remedy not found',
      });
      return;
    }

    // notifyUsers is a request flag from the admin form, not a stored field
    const { notifyUsers, _id: _ignoredId, id: _ignoredPublicId, ...changes } = req.body ?? {};
    const updated = await Remedy.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true });

    if (!updated) {
      res.status(404).json({
        status: 'error',
        message: 'Remedy not found',
      });
      return;
    }

    const obj = updated.toObject();
    // Going live counts as new; edits to live items notify only when the admin asks
    if (obj.status === 'Verified' && remedy.status !== 'Verified') {
      await notifyRemedyChange('added', obj);
    } else if (obj.status === 'Verified' && notifyUsers === true) {
      await notifyRemedyChange('updated', obj);
    }
    res.json({
      status: 'success',
      data: { ...obj, id: obj._id.toString() },
    });
  } catch (error: any) {
    console.error('Error updating remedy:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update remedy',
    });
  }
};

export const deleteRemedy = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const deleted = await Remedy.findByIdAndDelete(id);

    if (!deleted) {
      res.status(404).json({
        status: 'error',
        message: 'Remedy not found',
      });
      return;
    }

    res.json({
      status: 'success',
      message: 'Remedy deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting remedy:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete remedy',
    });
  }
};
